import { URL } from 'node:url';
import { answerQuestion } from './_lib/assistant.mjs';
import {
  buildDateBriefingResponse,
  getIndexes,
  getTodayIst,
  readJsonBody,
  sendJson,
  toInt,
} from './_lib/snapshot.mjs';

function resolvePathAndParams(req) {
  const url = new URL(req.url || '/api', `http://${req.headers.host || 'localhost'}`);
  const rewritten = url.searchParams.get('__path');
  const path = rewritten != null ? `/api/${rewritten.replace(/^\/+/, '')}` : url.pathname;
  return { path, params: url.searchParams };
}

function includesFold(val, q) {
  return String(val || '').toLowerCase().includes(q);
}

export default async function handler(req, res) {
  try {
    const { snapshot, billsById } = getIndexes();
    const { path, params } = resolvePathAndParams(req);
    const method = (req.method || 'GET').toUpperCase();

    // Health
    if (path === '/api/health' && method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        db: 'readonly_snapshot',
        generatedAt: snapshot.generatedAt,
        counts: snapshot.counts,
        syncing: null,
      });
    }

    // Exact database counts & coverage
    if (path === '/api/stats' && method === 'GET') {
      return sendJson(res, 200, {
        counts: snapshot.counts,
        coverage: snapshot.coverage,
        generatedAt: snapshot.generatedAt,
      });
    }

    // Sessions & sitting dates
    if (path === '/api/sessions' && method === 'GET') {
      const lokSabha = params.get('lokSabha');
      const sessions = lokSabha
        ? snapshot.sessions.filter((s) => Number(s.lok_sabha_no) === Number(lokSabha))
        : snapshot.sessions;
      return sendJson(res, 200, {
        sessions,
        recentSittingDates: snapshot.sittingDates.slice(0, 200),
      });
    }

    // Bills — list with filtering & pagination
    if (path === '/api/bills' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const house = params.get('house') || '';
      const category = params.get('category') || '';
      const year = params.get('year') || '';
      const ministry = params.get('ministry') || '';
      const status = params.get('status') || '';
      const origin = params.get('origin') || '';
      const sort = params.get('sort') || 'introduced_desc';
      const page = toInt(params.get('page'), 1, 1, 1000);
      const limit = toInt(params.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      let rows = snapshot.bills;
      if (q) {
        rows = rows.filter(
          (r) =>
            includesFold(r.official_title, q) ||
            includesFold(r.bill_number, q) ||
            includesFold(r.ministry, q) ||
            includesFold(r.plain_summary, q),
        );
      }
      if (house && house !== 'All') rows = rows.filter((r) => r.introducing_house === house);
      if (category && category !== 'All') rows = rows.filter((r) => r.category === category);
      if (year && year !== 'All') rows = rows.filter((r) => Number(r.introduction_year) === Number(year));
      if (ministry && ministry !== 'All') rows = rows.filter((r) => r.ministry === ministry);
      if (status && status !== 'All') rows = rows.filter((r) => r.current_status === status);
      if (origin === 'Government') rows = rows.filter((r) => r.is_government_bill === 1);
      if (origin === 'Private Member') rows = rows.filter((r) => r.is_government_bill === 0);

      const sorted = [...rows];
      if (sort === 'introduced_asc') {
        sorted.sort(
          (a, b) =>
            (a.introduction_date || '').localeCompare(b.introduction_date || '') ||
            (a.official_title || '').localeCompare(b.official_title || ''),
        );
      } else if (sort === 'updated_desc') {
        sorted.sort((a, b) => (b.last_updated_at || '').localeCompare(a.last_updated_at || ''));
      } else {
        sorted.sort(
          (a, b) =>
            (b.introduction_date || '').localeCompare(a.introduction_date || '') ||
            (a.official_title || '').localeCompare(b.official_title || ''),
        );
      }

      const paged = sorted.slice(offset, offset + limit);
      const bills = paged.map((r) => ({ ...r.record, dataOrigin: r.data_origin }));

      const yearsSet = new Set();
      const ministriesSet = new Set();
      const sessionsSet = new Set();
      for (const b of snapshot.bills) {
        if (b.introduction_year > 0) yearsSet.add(String(b.introduction_year));
        if (b.ministry) ministriesSet.add(b.ministry);
        if (b.session_name) sessionsSet.add(b.session_name);
      }

      return sendJson(res, 200, {
        total: sorted.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(sorted.length / limit)),
        facets: {
          years: Array.from(yearsSet).sort((a, b) => Number(b) - Number(a)),
          ministries: Array.from(ministriesSet).sort((a, b) => a.localeCompare(b)),
          sessions: Array.from(sessionsSet).sort((a, b) => b.localeCompare(a)),
        },
        bills,
      });
    }

    // Bill detail
    if (path.startsWith('/api/bills/') && method === 'GET') {
      const id = decodeURIComponent(path.slice('/api/bills/'.length));
      const row = billsById.get(id);
      if (!row) return sendJson(res, 404, { error: 'Bill not found' });
      return sendJson(res, 200, { bill: { ...row.record, dataOrigin: row.data_origin } });
    }

    // Briefings list / full map
    if (path === '/api/briefings' && method === 'GET') {
      const map = {};
      for (const r of snapshot.briefings) {
        map[r.date_iso] = r.report;
      }
      return sendJson(res, 200, {
        total: snapshot.briefings.length,
        dates: snapshot.briefings.map((r) => ({
          date: r.date_iso,
          sessionName: r.session_name,
          summary: r.summary,
          publicationStatus: r.publication_status,
          verificationStatus: r.verification_status,
          lastUpdatedAt: r.last_updated_at,
        })),
        reports: map,
      });
    }

    // Date-driven Daily Parliament Briefing
    if (path === '/api/parliament/briefing' && method === 'GET') {
      const requestedDate = (params.get('date') || getTodayIst()).trim();
      const result = buildDateBriefingResponse(requestedDate);
      return sendJson(res, result.status, result.body);
    }

    if (path.startsWith('/api/briefings/') && method === 'GET') {
      const date = decodeURIComponent(path.slice('/api/briefings/'.length)).trim();
      const result = buildDateBriefingResponse(date);
      return sendJson(res, result.status, result.body);
    }

    // Questions
    if (path === '/api/questions' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const house = params.get('house') || '';
      const qType = params.get('type') || '';
      const ministry = params.get('ministry') || '';
      const page = toInt(params.get('page'), 1, 1, 1000);
      const limit = toInt(params.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      let rows = snapshot.questions;
      if (q) {
        rows = rows.filter(
          (r) =>
            includesFold(r.subject, q) ||
            includesFold(r.question_number, q) ||
            includesFold(r.asked_by, q) ||
            includesFold(r.ministry, q),
        );
      }
      if (house && house !== 'All') rows = rows.filter((r) => r.house === house);
      if (qType && qType !== 'All') rows = rows.filter((r) => r.question_type === qType);
      if (ministry && ministry !== 'All') rows = rows.filter((r) => r.ministry === ministry);

      return sendJson(res, 200, {
        total: rows.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(rows.length / limit)),
        questions: rows.slice(offset, offset + limit),
      });
    }

    // Debates
    if (path === '/api/debates' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const house = params.get('house') || '';
      const cls = params.get('classification') || '';
      const page = toInt(params.get('page'), 1, 1, 1000);
      const limit = toInt(params.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      let rows = snapshot.debates;
      if (q) {
        rows = rows.filter(
          (r) =>
            includesFold(r.title, q) ||
            includesFold(r.debate_type, q) ||
            includesFold(JSON.stringify(r.participants || []), q) ||
            includesFold(r.summary, q),
        );
      }
      if (house && house !== 'All') rows = rows.filter((r) => r.house === house);
      if (cls && cls !== 'All') rows = rows.filter((r) => r.classification === cls);

      return sendJson(res, 200, {
        total: rows.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(rows.length / limit)),
        debates: rows.slice(offset, offset + limit),
      });
    }

    // Committee reports
    if (path === '/api/committees' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const page = toInt(params.get('page'), 1, 1, 1000);
      const limit = toInt(params.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      let rows = snapshot.committeeReports;
      if (q) {
        rows = rows.filter(
          (r) =>
            includesFold(r.title, q) ||
            includesFold(r.committee_name, q) ||
            includesFold(r.ministry, q),
        );
      }

      return sendJson(res, 200, {
        total: rows.length,
        page,
        limit,
        reports: rows.slice(offset, offset + limit),
      });
    }

    // Enacted Acts
    if (path === '/api/acts' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const limit = toInt(params.get('limit'), 50, 1, 200);
      let rows = snapshot.enactedActs;
      if (q) {
        rows = rows.filter((r) => includesFold(r.title, q) || includesFold(r.ministry, q));
      }
      return sendJson(res, 200, { total: rows.length, acts: rows.slice(0, limit) });
    }

    // Source documents
    if (path === '/api/documents' && method === 'GET') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const docType = params.get('type') || '';
      const page = toInt(params.get('page'), 1, 1, 1000);
      const limit = toInt(params.get('limit'), 30, 1, 200);
      const offset = (page - 1) * limit;

      let rows = snapshot.documents;
      if (q) rows = rows.filter((r) => includesFold(r.title, q) || includesFold(r.institution, q));
      if (docType && docType !== 'All') rows = rows.filter((r) => r.document_type === docType);

      return sendJson(res, 200, {
        total: rows.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(rows.length / limit)),
        documents: rows.slice(offset, offset + limit),
      });
    }

    // Grounded AI Assistance Q&A
    if (path === '/api/assistant/ask' && method === 'POST') {
      const body = await readJsonBody(req);
      const q = String(body.query || '').trim();
      const cat = String(body.category || 'all').trim();
      if (!q && (!cat || cat === 'all')) {
        return sendJson(res, 400, { error: 'Please enter a question or pick a category.' });
      }
      const answer = await answerQuestion({ query: q, category: cat });
      return sendJson(res, 200, answer);
    }

    // Operations Console telemetry (read-only on Vercel snapshot)
    if (path === '/api/ops/status' && method === 'GET') {
      const pendingBriefings = snapshot.briefings
        .filter((b) => b.publication_status !== 'published')
        .map((b) => ({
          date_iso: b.date_iso,
          session_name: b.session_name,
          summary: b.summary,
          publication_status: b.publication_status,
          last_updated_at: b.last_updated_at,
        }));
      const pendingBills = snapshot.bills
        .filter((b) => b.publication_status !== 'published')
        .sort((a, b) => (b.last_updated_at || '').localeCompare(a.last_updated_at || ''))
        .slice(0, 30)
        .map((b) => ({
          id: b.id,
          official_title: b.official_title,
          introducing_house: b.introducing_house,
          current_status: b.current_status,
          data_origin: b.data_origin,
          last_updated_at: b.last_updated_at,
        }));

      return sendJson(res, 200, {
        mode: 'readonly_snapshot',
        generatedAt: snapshot.generatedAt,
        syncing: null,
        counts: snapshot.counts,
        sources: snapshot.syncSources,
        runs: snapshot.syncRuns,
        errors: snapshot.syncErrors,
        pendingBriefings,
        pendingBills,
      });
    }

    // Honest read-only responses for write/sync routes on Vercel serverless snapshot
    if (
      (method === 'PUT' && (path.startsWith('/api/bills/') || path.startsWith('/api/briefings/'))) ||
      (method === 'POST' &&
        (path === '/api/ops/sync' ||
          path.startsWith('/api/ops/review/briefing/') ||
          path.startsWith('/api/ops/review/bill/'))) ||
      ((method === 'POST' || method === 'GET') && path === '/api/cron/sync-calendar')
    ) {
      return sendJson(res, 501, {
        error:
          'This endpoint is read-only on Vercel serverless snapshot deployments. Run local server/server.mjs with SQLite for editorial writes and live syncs, then run "npm run export:snapshot" and redeploy.',
        mode: 'readonly_snapshot',
      });
    }

    return sendJson(res, 404, { error: `Unknown endpoint: ${method} ${path}` });
  } catch (err) {
    console.error('[vercel api error]', err);
    return sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
}
