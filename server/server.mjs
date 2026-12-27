import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';
import { URL } from 'node:url';
import { answerQuestion } from './assistant.mjs';
import { syncSessionCalendar } from './calendarSync.mjs';
import { ROOT_DIR, getDb, getExactCounts } from './db.mjs';
import { runFullSync, runSourceSync } from './ingest.mjs';

/** Load .env.local (then .env) into process.env without exposing secrets to client */
function loadLocalEnv() {
  for (const name of ['.env.local', '.env']) {
    const filePath = join(ROOT_DIR, name);
    if (!existsSync(filePath)) continue;
    try {
      const content = readFileSync(filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && !process.env[key]) process.env[key] = val;
      }
    } catch {
      // Ignore unreadable env files
    }
  }
}
loadLocalEnv();

const PORT = Number(process.env.LOKLEKHA_API_PORT || 3007);
const HOST = process.env.LOKLEKHA_API_HOST || '127.0.0.1';

let activeSync = null;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function toInt(v, fallback, min = 1, max = 500) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function getTodayIst() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildDateBriefingResponse(db, date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { status: 400, body: { error: 'Invalid date format. Expected YYYY-MM-DD.' } };
  }

  const todayIst = getTodayIst();
  const availableDates = db
    .prepare(`SELECT date_iso FROM briefings ORDER BY date_iso DESC`)
    .all()
    .map((r) => r.date_iso);

  const sittingRow = db
    .prepare(
      `SELECT sd.date_iso, sd.house, sd.status, s.session_label, s.period_text
       FROM sitting_dates sd
       JOIN sessions s ON s.id = sd.session_id
       WHERE sd.date_iso = ?
       LIMIT 1`,
    )
    .get(date);

  const calBounds = db
    .prepare(`SELECT MIN(date_iso) AS min_d, MAX(date_iso) AS max_d FROM sitting_dates`)
    .get();

  const row = db
    .prepare(`SELECT report_json, publication_status, verification_status, last_updated_at FROM briefings WHERE date_iso = ?`)
    .get(date);

  // Also check live row counts strictly for this exact date
  const qCount = db.prepare(`SELECT COUNT(*) AS n FROM questions WHERE date_iso = ?`).get(date).n;
  const dCount = db.prepare(`SELECT COUNT(*) AS n FROM debates WHERE date_iso = ?`).get(date).n;
  const cCount = db.prepare(`SELECT COUNT(*) AS n FROM committee_reports WHERE date_iso = ?`).get(date).n;
  const bCount = db.prepare(`SELECT COUNT(*) AS n FROM bills WHERE introduction_date = ?`).get(date).n;
  const hasAnyRows = Boolean(row) || qCount > 0 || dCount > 0 || cCount > 0 || bCount > 0;

  let dayState = 'not_collected';
  let stateMessage = 'Records for this date have not yet been collected by LokLekha.';

  if (row) {
    const isPub = row.publication_status === 'published' || row.publication_status === 'updated_with_documents';
    dayState = isPub ? 'available_published' : 'available_draft';
    stateMessage = isPub
      ? 'Published briefing backed by verified source documents.'
      : 'Source-backed draft briefing awaiting human verification.';
  } else if (date > todayIst) {
    dayState = sittingRow ? 'future_scheduled' : 'future_date';
    stateMessage = sittingRow
      ? `Scheduled sitting date (${sittingRow.session_label}) — proceedings have not occurred yet.`
      : 'This date is in the future — no parliamentary sitting has occurred yet.';
  } else if (sittingRow) {
    dayState = 'not_collected';
    stateMessage = `Official Lok Sabha calendar lists ${sittingRow.session_label} as a sitting day on ${date}, but records for this date have not yet been collected by LokLekha.`;
  } else if (calBounds?.min_d && calBounds?.max_d && date >= calBounds.min_d && date <= calBounds.max_d && !hasAnyRows) {
    dayState = 'no_sitting';
    stateMessage = 'No parliamentary sitting recorded for this date in the official Lok Sabha calendar (13th–18th Lok Sabha).';
  }

  return {
    status: 200,
    body: {
      date,
      todayIst,
      dayState,
      stateMessage,
      isOfficialSitting: Boolean(sittingRow),
      sessionLabel: sittingRow?.session_label || null,
      sessionPeriod: sittingRow?.period_text || null,
      recordCounts: {
        questions: qCount,
        debates: dCount,
        committeeReports: cCount,
        bills: bCount,
      },
      availableDates,
      report: row ? JSON.parse(row.report_json) : null,
    },
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const db = getDb();
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const path = url.pathname;
    const method = req.method || 'GET';

    // Health
    if (path === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, db: 'sqlite', counts: getExactCounts(db), syncing: activeSync });
    }

    // Exact database counts
    if (path === '/api/stats' && method === 'GET') {
      const counts = getExactCounts(db);
      const coverage = db
        .prepare(`
          SELECT
            (SELECT MIN(date_iso) FROM questions WHERE date_iso != '') AS q_min,
            (SELECT MAX(date_iso) FROM questions WHERE date_iso != '') AS q_max,
            (SELECT MIN(date_iso) FROM debates WHERE date_iso != '') AS d_min,
            (SELECT MAX(date_iso) FROM debates WHERE date_iso != '') AS d_max,
            (SELECT MIN(introduction_year) FROM bills WHERE introduction_year > 0) AS b_min,
            (SELECT MAX(introduction_year) FROM bills WHERE introduction_year > 0) AS b_max,
            (SELECT MIN(date_iso) FROM committee_reports WHERE date_iso != '') AS c_min,
            (SELECT MAX(date_iso) FROM committee_reports WHERE date_iso != '') AS c_max,
            (SELECT MIN(date_iso) FROM sitting_dates) AS s_min,
            (SELECT MAX(date_iso) FROM sitting_dates) AS s_max
        `)
        .get();
      return sendJson(res, 200, { counts, coverage });
    }

    // Sessions & sitting dates
    if (path === '/api/sessions' && method === 'GET') {
      const lokSabha = url.searchParams.get('lokSabha');
      const rows = lokSabha
        ? db.prepare(`SELECT * FROM sessions WHERE lok_sabha_no = ? ORDER BY lok_sabha_no DESC, session_no DESC`).all(Number(lokSabha))
        : db.prepare(`SELECT * FROM sessions ORDER BY lok_sabha_no DESC, session_no DESC`).all();
      const sittings = db
        .prepare(`SELECT * FROM sitting_dates ORDER BY date_iso DESC LIMIT 200`)
        .all();
      return sendJson(res, 200, { sessions: rows, recentSittingDates: sittings });
    }

    // Bills — list with real SQL filtering & pagination
    if (path === '/api/bills' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const house = url.searchParams.get('house') || '';
      const category = url.searchParams.get('category') || '';
      const year = url.searchParams.get('year') || '';
      const ministry = url.searchParams.get('ministry') || '';
      const status = url.searchParams.get('status') || '';
      const origin = url.searchParams.get('origin') || '';
      const sort = url.searchParams.get('sort') || 'introduced_desc';
      const page = toInt(url.searchParams.get('page'), 1, 1, 1000);
      const limit = toInt(url.searchParams.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      const where = [];
      const params = [];
      if (q) {
        where.push('(official_title LIKE ? OR bill_number LIKE ? OR ministry LIKE ? OR plain_summary LIKE ?)');
        const pat = `%${q}%`;
        params.push(pat, pat, pat, pat);
      }
      if (house && house !== 'All') { where.push('introducing_house = ?'); params.push(house); }
      if (category && category !== 'All') { where.push('category = ?'); params.push(category); }
      if (year && year !== 'All') { where.push('introduction_year = ?'); params.push(Number(year)); }
      if (ministry && ministry !== 'All') { where.push('ministry = ?'); params.push(ministry); }
      if (status && status !== 'All') { where.push('current_status = ?'); params.push(status); }
      if (origin === 'Government') { where.push('is_government_bill = 1'); }
      if (origin === 'Private Member') { where.push('is_government_bill = 0'); }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const orderSql =
        sort === 'introduced_asc'
          ? 'ORDER BY introduction_date ASC, official_title ASC'
          : sort === 'updated_desc'
            ? 'ORDER BY last_updated_at DESC'
            : 'ORDER BY introduction_date DESC, official_title ASC';

      const total = db.prepare(`SELECT COUNT(*) AS n FROM bills ${whereSql}`).get(...params).n;
      const rows = db.prepare(`SELECT id, data_origin, record_json FROM bills ${whereSql} ${orderSql} LIMIT ? OFFSET ?`).all(...params, limit, offset);
      const bills = rows.map((r) => ({ ...JSON.parse(r.record_json), dataOrigin: r.data_origin }));

      const years = db.prepare(`SELECT DISTINCT introduction_year AS y FROM bills WHERE introduction_year > 0 ORDER BY y DESC`).all().map((x) => String(x.y));
      const ministries = db.prepare(`SELECT DISTINCT ministry AS m FROM bills WHERE ministry IS NOT NULL AND ministry != '' ORDER BY m ASC`).all().map((x) => x.m);
      const sessions = db.prepare(`SELECT DISTINCT session_name AS s FROM bills WHERE session_name IS NOT NULL AND session_name != '' ORDER BY s DESC`).all().map((x) => x.s);

      return sendJson(res, 200, {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        facets: { years, ministries, sessions },
        bills,
      });
    }

    // Bill detail
    if (path.startsWith('/api/bills/') && method === 'GET') {
      const id = decodeURIComponent(path.slice('/api/bills/'.length));
      const row = db.prepare(`SELECT data_origin, record_json FROM bills WHERE id = ?`).get(id);
      if (!row) return sendJson(res, 404, { error: 'Bill not found' });
      return sendJson(res, 200, { bill: { ...JSON.parse(row.record_json), dataOrigin: row.data_origin } });
    }

    // Save/update Bill from review console
    if (path.startsWith('/api/bills/') && method === 'PUT') {
      const id = decodeURIComponent(path.slice('/api/bills/'.length));
      const bill = await readBody(req);
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO bills (
          id, official_title, bill_number, category, is_government_bill,
          introducing_house, introduction_date, introduction_year, introducing_member,
          ministry, session_name, plain_summary, current_status, latest_development,
          full_text_url, verification_status, publication_status, record_json, last_updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          official_title = excluded.official_title,
          bill_number = excluded.bill_number,
          category = excluded.category,
          is_government_bill = excluded.is_government_bill,
          introducing_house = excluded.introducing_house,
          introduction_date = excluded.introduction_date,
          introduction_year = excluded.introduction_year,
          introducing_member = excluded.introducing_member,
          ministry = excluded.ministry,
          session_name = excluded.session_name,
          plain_summary = excluded.plain_summary,
          current_status = excluded.current_status,
          latest_development = excluded.latest_development,
          full_text_url = excluded.full_text_url,
          verification_status = excluded.verification_status,
          publication_status = excluded.publication_status,
          record_json = excluded.record_json,
          last_updated_at = excluded.last_updated_at
      `).run(
        id,
        bill.officialTitle || '',
        bill.billNumber || '',
        bill.category || 'Government Bill',
        bill.isGovernmentBill ? 1 : 0,
        bill.introducingHouse || 'Lok Sabha',
        bill.introductionDate || '',
        Number(bill.introductionYear) || 0,
        bill.introducingMember || '',
        bill.ministry || '',
        bill.sessionName || '',
        bill.plainSummary || '',
        bill.currentStatus || 'Proposed',
        bill.latestDevelopment || '',
        bill.fullTextUrl || '',
        bill.verificationStatus || 'unverified',
        bill.publicationStatus || 'draft',
        JSON.stringify({ ...bill, id, lastUpdatedAt: now }),
        now,
      );
      return sendJson(res, 200, { ok: true, id, lastUpdatedAt: now });
    }

    // Briefings list / full map (powers DailyBriefingPage & ParliamentExplorerPage cleanly!)
    if (path === '/api/briefings' && method === 'GET') {
      const rows = db.prepare(`SELECT date_iso, session_name, summary, publication_status, verification_status, last_updated_at, report_json FROM briefings ORDER BY date_iso DESC`).all();
      const map = {};
      for (const r of rows) {
        map[r.date_iso] = JSON.parse(r.report_json);
      }
      return sendJson(res, 200, {
        total: rows.length,
        dates: rows.map((r) => ({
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

    // Date-driven Daily Parliament Briefing endpoint (never falls back to another date)
    if (path === '/api/parliament/briefing' && method === 'GET') {
      const requestedDate = (url.searchParams.get('date') || getTodayIst()).trim();
      const result = buildDateBriefingResponse(db, requestedDate);
      return sendJson(res, result.status, result.body);
    }

    if (path.startsWith('/api/briefings/') && method === 'GET') {
      const date = decodeURIComponent(path.slice('/api/briefings/'.length)).trim();
      const result = buildDateBriefingResponse(db, date);
      return sendJson(res, result.status, result.body);
    }

    if (path.startsWith('/api/briefings/') && method === 'PUT') {
      const date = decodeURIComponent(path.slice('/api/briefings/'.length));
      const report = await readBody(req);
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO briefings (date_iso, session_name, summary, publication_status, verification_status, last_updated_at, reviewed_by, published_at, report_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(date_iso) DO UPDATE SET
          session_name = excluded.session_name,
          summary = excluded.summary,
          publication_status = excluded.publication_status,
          verification_status = excluded.verification_status,
          last_updated_at = excluded.last_updated_at,
          reviewed_by = excluded.reviewed_by,
          published_at = excluded.published_at,
          report_json = excluded.report_json
      `).run(
        date,
        report.sessionName || '',
        report.summary || '',
        report.publicationStatus || 'draft_generated',
        report.verificationStatus || 'unverified',
        now,
        report.reviewedBy || null,
        report.publishedAt || null,
        JSON.stringify({ ...report, date, lastUpdatedAt: now }),
      );
      return sendJson(res, 200, { ok: true, date, lastUpdatedAt: now });
    }

    // Questions — searchable & paginated
    if (path === '/api/questions' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const house = url.searchParams.get('house') || '';
      const qType = url.searchParams.get('type') || '';
      const ministry = url.searchParams.get('ministry') || '';
      const page = toInt(url.searchParams.get('page'), 1, 1, 1000);
      const limit = toInt(url.searchParams.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      const where = [];
      const params = [];
      if (q) {
        where.push('(subject LIKE ? OR question_number LIKE ? OR asked_by LIKE ? OR ministry LIKE ?)');
        const pat = `%${q}%`;
        params.push(pat, pat, pat, pat);
      }
      if (house && house !== 'All') { where.push('house = ?'); params.push(house); }
      if (qType && qType !== 'All') { where.push('question_type = ?'); params.push(qType); }
      if (ministry && ministry !== 'All') { where.push('ministry = ?'); params.push(ministry); }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS n FROM questions ${whereSql}`).get(...params).n;
      const rows = db.prepare(`SELECT * FROM questions ${whereSql} ORDER BY date_iso DESC, CAST(question_number AS INTEGER) ASC LIMIT ? OFFSET ?`).all(...params, limit, offset);
      return sendJson(res, 200, { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), questions: rows });
    }

    // Debates — searchable & paginated
    if (path === '/api/debates' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const house = url.searchParams.get('house') || '';
      const cls = url.searchParams.get('classification') || '';
      const page = toInt(url.searchParams.get('page'), 1, 1, 1000);
      const limit = toInt(url.searchParams.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;

      const where = [];
      const params = [];
      if (q) {
        where.push('(title LIKE ? OR debate_type LIKE ? OR participants_json LIKE ? OR summary LIKE ?)');
        const pat = `%${q}%`;
        params.push(pat, pat, pat, pat);
      }
      if (house && house !== 'All') { where.push('house = ?'); params.push(house); }
      if (cls && cls !== 'All') { where.push('classification = ?'); params.push(cls); }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS n FROM debates ${whereSql}`).get(...params).n;
      const rows = db.prepare(`SELECT * FROM debates ${whereSql} ORDER BY date_iso DESC, is_uncorrected DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
      return sendJson(res, 200, {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        debates: rows.map((r) => ({ ...r, participants: JSON.parse(r.participants_json || '[]') })),
      });
    }

    // Committee reports
    if (path === '/api/committees' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const page = toInt(url.searchParams.get('page'), 1, 1, 1000);
      const limit = toInt(url.searchParams.get('limit'), 25, 1, 200);
      const offset = (page - 1) * limit;
      const whereSql = q ? `WHERE title LIKE ? OR committee_name LIKE ? OR ministry LIKE ?` : '';
      const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
      const total = db.prepare(`SELECT COUNT(*) AS n FROM committee_reports ${whereSql}`).get(...params).n;
      const rows = db.prepare(`SELECT * FROM committee_reports ${whereSql} ORDER BY date_iso DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
      return sendJson(res, 200, { total, page, limit, reports: rows });
    }

    // Enacted Acts (India Code)
    if (path === '/api/acts' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = toInt(url.searchParams.get('limit'), 50, 1, 200);
      const rows = q
        ? db.prepare(`SELECT * FROM enacted_acts WHERE title LIKE ? OR ministry LIKE ? ORDER BY act_year DESC LIMIT ?`).all(`%${q}%`, `%${q}%`, limit)
        : db.prepare(`SELECT * FROM enacted_acts ORDER BY act_year DESC LIMIT ?`).all(limit);
      return sendJson(res, 200, { total: rows.length, acts: rows });
    }

    // Source documents
    if (path === '/api/documents' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const docType = url.searchParams.get('type') || '';
      const page = toInt(url.searchParams.get('page'), 1, 1, 1000);
      const limit = toInt(url.searchParams.get('limit'), 30, 1, 200);
      const offset = (page - 1) * limit;
      const where = [];
      const params = [];
      if (q) { where.push('(title LIKE ? OR institution LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
      if (docType && docType !== 'All') { where.push('document_type = ?'); params.push(docType); }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS n FROM sources ${whereSql}`).get(...params).n;
      const rows = db.prepare(`SELECT id, source_key, title, institution, house, document_type, document_url, pdf_url, parliamentary_date, publication_date, retrieved_at, version, sha256, is_official, is_uncorrected, verification_status FROM sources ${whereSql} ORDER BY parliamentary_date DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
      return sendJson(res, 200, { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), documents: rows });
    }

    // Protected daily calendar sync endpoint (requires CRON_SECRET header)
    if (path === '/api/cron/sync-calendar' && (method === 'POST' || method === 'GET')) {
      const secret = (process.env.CRON_SECRET || '').trim();
      if (!secret) {
        return sendJson(res, 503, { error: 'CRON_SECRET is not configured on the server.' });
      }
      const authHeader = String(req.headers['authorization'] || '');
      const xSecret = String(req.headers['x-cron-secret'] || '');
      const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : xSecret.trim();
      if (!provided || provided !== secret) {
        return sendJson(res, 401, { error: 'Unauthorized: invalid or missing CRON_SECRET header.' });
      }
      const result = await syncSessionCalendar(db);
      return sendJson(res, 200, result);
    }

    // Grounded AI Assistance Q&A (searches real SQLite records; zero fabrication)
    if (path === '/api/assistant/ask' && method === 'POST') {
      const body = await readBody(req);
      const q = String(body.query || '').trim();
      const cat = String(body.category || 'all').trim();
      if (!q && (!cat || cat === 'all')) {
        return sendJson(res, 400, { error: 'Please enter a question or pick a category.' });
      }
      const answer = await answerQuestion({ query: q, category: cat }, db);
      return sendJson(res, 200, answer);
    }

    // Operations Console telemetry
    if (path === '/api/ops/status' && method === 'GET') {
      const counts = getExactCounts(db);
      const sources = db.prepare(`SELECT * FROM sync_sources ORDER BY is_official DESC, source_key ASC`).all();
      const runs = db.prepare(`SELECT * FROM sync_runs ORDER BY id DESC LIMIT 30`).all();
      const errors = db.prepare(`SELECT * FROM sync_errors ORDER BY id DESC LIMIT 30`).all();
      const pendingBriefings = db.prepare(`SELECT date_iso, session_name, summary, publication_status, last_updated_at FROM briefings WHERE publication_status != 'published' ORDER BY date_iso DESC`).all();
      const pendingBills = db.prepare(`SELECT id, official_title, introducing_house, current_status, data_origin, last_updated_at FROM bills WHERE publication_status != 'published' ORDER BY last_updated_at DESC LIMIT 30`).all();
      return sendJson(res, 200, {
        syncing: activeSync,
        counts,
        sources,
        runs,
        errors,
        pendingBriefings,
        pendingBills,
      });
    }

    // Trigger manual sync
    if (path === '/api/ops/sync' && method === 'POST') {
      if (activeSync) {
        return sendJson(res, 409, { error: `Sync already running (${activeSync})` });
      }
      const body = await readBody(req);
      const target = body.sourceKey || 'all';
      activeSync = target;
      (async () => {
        try {
          if (target === 'all') await runFullSync(db);
          else await runSourceSync(target, db);
        } catch (err) {
          console.error('[sync error]', err);
        } finally {
          activeSync = null;
        }
      })();
      return sendJson(res, 202, { ok: true, started: target });
    }

    // Approve / reject publication
    if (path.startsWith('/api/ops/review/briefing/') && method === 'POST') {
      const date = decodeURIComponent(path.slice('/api/ops/review/briefing/'.length));
      const { decision, reviewer } = await readBody(req);
      const row = db.prepare(`SELECT report_json FROM briefings WHERE date_iso = ?`).get(date);
      if (!row) return sendJson(res, 404, { error: 'Briefing not found' });
      const report = JSON.parse(row.report_json);
      const now = new Date().toISOString();
      const pubStatus = decision === 'approve' ? 'published' : 'awaiting_verification';
      const verStatus = decision === 'approve' ? 'verified' : 'flagged';
      report.publicationStatus = pubStatus;
      report.verificationStatus = verStatus;
      report.reviewedBy = reviewer || 'Ops Reviewer';
      if (decision === 'approve') report.publishedAt = now;
      report.lastUpdatedAt = now;
      db.prepare(`UPDATE briefings SET publication_status = ?, verification_status = ?, reviewed_by = ?, published_at = ?, last_updated_at = ?, report_json = ? WHERE date_iso = ?`)
        .run(pubStatus, verStatus, report.reviewedBy, report.publishedAt || null, now, JSON.stringify(report), date);
      return sendJson(res, 200, { ok: true, date, publicationStatus: pubStatus });
    }

    if (path.startsWith('/api/ops/review/bill/') && method === 'POST') {
      const id = decodeURIComponent(path.slice('/api/ops/review/bill/'.length));
      const { decision } = await readBody(req);
      const row = db.prepare(`SELECT record_json FROM bills WHERE id = ?`).get(id);
      if (!row) return sendJson(res, 404, { error: 'Bill not found' });
      const bill = JSON.parse(row.record_json);
      const now = new Date().toISOString();
      bill.publicationStatus = decision === 'approve' ? 'published' : 'draft';
      bill.verificationStatus = decision === 'approve' ? 'verified' : 'flagged';
      bill.lastUpdatedAt = now;
      db.prepare(`UPDATE bills SET publication_status = ?, verification_status = ?, last_updated_at = ?, record_json = ? WHERE id = ?`)
        .run(bill.publicationStatus, bill.verificationStatus, now, JSON.stringify(bill), id);
      return sendJson(res, 200, { ok: true, id, publicationStatus: bill.publicationStatus });
    }

    return sendJson(res, 404, { error: `Unknown endpoint: ${method} ${path}` });
  } catch (err) {
    console.error('[api error]', err);
    return sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  const counts = getExactCounts();
  console.log(`LokLekha API server listening on http://${HOST}:${PORT}`);
  console.log('SQLite DB counts:', JSON.stringify(counts));
});
