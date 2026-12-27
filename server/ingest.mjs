import { createHash } from 'node:crypto';
import { getDb, getExactCounts } from './db.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 LokLekhaCivicIndexer/1.0';

const ELIB = 'https://elibrary.sansad.in/server/api';
const COLLECTIONS = {
  bills: '865c088e-f3e9-49ae-8c80-755e5f487a47',
  questions: '75228d43-3a98-4b7d-b90f-ffec6aa9fa11',
  debatesPart2: '03c67f26-e547-4c6f-914d-e4b443281a8c',
  uncorrectedDebates: '120464b3-dcd9-410a-b19d-a7802da2674f',
  bulletin1: 'f1f213a8-02de-4935-a37a-f405426b2055',
  bulletin2: 'bbc134dc-2545-4c0d-a3ac-c91006397c19',
  committeeReports: '571cd23f-4973-410f-a639-dabb4cbd805b',
  committeeBills: '50a63200-7e39-404a-b89e-8f561ed4caad',
};

const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();

function slugify(s) {
  return (
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `rec-${Date.now().toString(36)}`
  );
}

function dmyToIso(dmy) {
  if (!dmy) return '';
  const m = String(dmy).trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!m) {
    if (/^\d{4}-\d{2}-\d{2}/.test(dmy)) return dmy.slice(0, 10);
    if (/^\d{4}$/.test(dmy)) return `${dmy}-01-01`;
    return '';
  }
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function parseMonthDate(str) {
  if (!str) return '';
  const m = String(str).trim().match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
  if (!m) return dmyToIso(str);
  const months = {
    jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
    apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
    aug: '08', august: '08', sep: '09', sept: '09', september: '09',
    oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12',
  };
  const mm = months[m[1].toLowerCase()];
  if (!mm) return '';
  return `${m[3]}-${mm}-${m[2].padStart(2, '0')}`;
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&quot;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

function metaVal(meta, key) {
  const arr = meta?.[key];
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return String(arr[0]?.value ?? '').trim();
}

function metaAll(meta, key) {
  const arr = meta?.[key];
  if (!Array.isArray(arr)) return [];
  return arr.map((x) => String(x?.value ?? '').trim()).filter(Boolean);
}

async function fetchWithRetry(url, opts = {}, retries = 2, delayMs = 450) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        ...opts,
        headers: {
          'User-Agent': UA,
          ...(opts.headers || {}),
        },
        signal: AbortSignal.timeout(opts.timeoutMs || 20000),
      });
      if (!res.ok) {
        if (res.status >= 500 || res.status === 429) {
          throw new Error(`HTTP ${res.status} (retryable)`);
        }
        throw new Error(`HTTP ${res.status}`);
      }
      return res;
    } catch (e) {
      lastErr = e;
      if (i < retries) await sleep(delayMs * (i + 1));
    }
  }
  throw lastErr;
}

async function fetchJson(url) {
  const res = await fetchWithRetry(url, { headers: { Accept: 'application/json' } });
  return res.json();
}

async function fetchText(url) {
  const res = await fetchWithRetry(url, { headers: { Accept: 'text/html,*/*;q=0.8' } });
  return res.text();
}

async function resolvePdfBitstream(bundlesHref) {
  if (!bundlesHref) return null;
  try {
    const b = await fetchJson(bundlesHref);
    const orig = (b?._embedded?.bundles || []).find((x) => x.name === 'ORIGINAL');
    if (!orig?._links?.bitstreams?.href) return null;
    const bs = await fetchJson(orig._links.bitstreams.href);
    const first = bs?._embedded?.bitstreams?.[0];
    return first?._links?.content?.href || null;
  } catch {
    return null;
  }
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function startRun(db, sourceKey) {
  const startedAt = nowIso();
  const r = db
    .prepare(
      `INSERT INTO sync_runs (source_key, started_at, status) VALUES (?, ?, 'running')`,
    )
    .run(sourceKey, startedAt);
  db.prepare(`UPDATE sync_sources SET status = 'running', last_error = NULL WHERE source_key = ?`).run(sourceKey);
  return { runId: Number(r.lastInsertRowid), startedAt, imported: 0, updated: 0, skipped: 0, errors: 0, logs: [] };
}

function logError(db, run, sourceKey, targetUrl, err) {
  run.errors++;
  const msg = err?.message || String(err);
  db.prepare(
    `INSERT INTO sync_errors (run_id, source_key, target_url, error_message, created_at) VALUES (?, ?, ?, ?, ?)`,
  ).run(run.runId, sourceKey, targetUrl, msg, nowIso());
  run.logs.push({ level: 'error', url: targetUrl, message: msg });
}

function finishRun(db, run, sourceKey, status, checkpoint = '', coverageNote = null) {
  const finishedAt = nowIso();
  db.prepare(
    `UPDATE sync_runs
     SET finished_at = ?, status = ?, imported_count = ?, updated_count = ?, skipped_count = ?, error_count = ?, checkpoint = ?, log_json = ?
     WHERE id = ?`,
  ).run(
    finishedAt,
    status,
    run.imported,
    run.updated,
    run.skipped,
    run.errors,
    checkpoint,
    JSON.stringify(run.logs.slice(0, 40)),
    run.runId,
  );
  if (status === 'success' || status === 'partial') {
    db.prepare(
      `UPDATE sync_sources
       SET status = ?, last_success_at = ?, total_imported = total_imported + ?, total_updated = total_updated + ?, total_skipped = total_skipped + ?,
           coverage_note = COALESCE(?, coverage_note)
       WHERE source_key = ?`,
    ).run(status, finishedAt, run.imported, run.updated, run.skipped, coverageNote, sourceKey);
  } else {
    const lastErr = run.logs.find((l) => l.level === 'error')?.message || 'Sync failed';
    db.prepare(
      `UPDATE sync_sources SET status = 'failed', last_failure_at = ?, last_error = ? WHERE source_key = ?`,
    ).run(finishedAt, lastErr, sourceKey);
  }
  return {
    sourceKey,
    runId: run.runId,
    status,
    imported: run.imported,
    updated: run.updated,
    skipped: run.skipped,
    errors: run.errors,
    checkpoint,
  };
}

function upsertSource(db, s, run) {
  const existing = db.prepare(`SELECT id, sha256, version, pdf_url FROM sources WHERE id = ?`).get(s.id);
  const hash = sha256(JSON.stringify({ t: s.title, u: s.documentUrl, d: s.parliamentaryDate, p: s.pdfUrl || '' }));
  if (!existing) {
    db.prepare(
      `INSERT INTO sources (id, source_key, title, institution, house, document_type, document_url, pdf_url, parliamentary_date, publication_date, retrieved_at, version, sha256, is_official, is_uncorrected, verification_status, raw_text, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'unverified', ?, ?)`,
    ).run(
      s.id,
      s.sourceKey,
      s.title,
      s.institution,
      s.house,
      s.documentType,
      s.documentUrl,
      s.pdfUrl || null,
      s.parliamentaryDate || '',
      s.publicationDate || null,
      nowIso(),
      hash,
      s.isOfficial ? 1 : 0,
      s.isUncorrected ? 1 : 0,
      s.rawText || null,
      s.metadataJson || null,
    );
    return { kind: 'inserted', existingPdf: s.pdfUrl || null };
  }
  if (existing.sha256 === hash) {
    return { kind: 'skipped', existingPdf: existing.pdf_url };
  }
  db.prepare(
    `UPDATE sources
     SET title = ?, pdf_url = COALESCE(?, pdf_url), retrieved_at = ?, version = ?, sha256 = ?, raw_text = COALESCE(?, raw_text), metadata_json = COALESCE(?, metadata_json)
     WHERE id = ?`,
  ).run(
    s.title,
    s.pdfUrl || null,
    nowIso(),
    existing.version + 1,
    hash,
    s.rawText || null,
    s.metadataJson || null,
    s.id,
  );
  if (run) run.updated += 0;
  return { kind: 'updated', existingPdf: s.pdfUrl || existing.pdf_url };
}

/* --------------------------------------------------------------------------
   1. DIGITAL SANSAD: 13th–18th Lok Sabha Sessions & Sitting Dates
   -------------------------------------------------------------------------- */
export async function syncSansadSessions(db = getDb()) {
  const key = 'sansad_sessions';
  const run = startRun(db, key);
  const url = 'https://sansad.in/api_ls/business/AllLoksabhaAndSessionDates';
  try {
    const data = await fetchJson(url);
    const insSession = db.prepare(`
      INSERT INTO sessions (id, house, lok_sabha_no, session_no, session_label, period_text, sitting_count, source_url, retrieved_at)
      VALUES (?, 'Lok Sabha', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET period_text = excluded.period_text, sitting_count = excluded.sitting_count, retrieved_at = excluded.retrieved_at
    `);
    const insDate = db.prepare(`
      INSERT INTO sitting_dates (id, session_id, house, date_iso, status, source_url, retrieved_at)
      VALUES (?, ?, 'Lok Sabha', ?, 'sitting', ?, ?)
      ON CONFLICT(id) DO NOTHING
    `);

    const now = nowIso();
    for (const ls of Array.isArray(data) ? data : []) {
      const lsNo = Number(ls.loksabha);
      for (const sess of ls.sessions || []) {
        const sNo = Number(sess.sessionNo);
        const id = `ls-${lsNo}-s-${sNo}`;
        const label = `${lsNo}th Lok Sabha · Session ${sNo}`;
        const period = Array.isArray(sess.sessionPeriod) ? sess.sessionPeriod.join(', ') : '';
        const dates = Array.isArray(sess.dates) ? sess.dates : [];
        const existed = db.prepare(`SELECT id FROM sessions WHERE id = ?`).get(id);
        insSession.run(id, lsNo, sNo, label, period, dates.length, url, now);
        if (existed) run.updated++;
        else run.imported++;

        for (const d of dates) {
          const iso = dmyToIso(d);
          if (!iso) continue;
          const dId = `ls:${iso}`;
          const info = insDate.run(dId, id, iso, url, now);
          if (info.changes > 0) run.imported++;
          else run.skipped++;
        }
      }
    }

    // Store official API record in sources table for provenance
    upsertSource(db, {
      id: 'src:sansad:ls-sessions',
      sourceKey: key,
      title: 'Digital Sansad — All Lok Sabha Sessions & Sitting Dates (13th–18th LS)',
      institution: 'Lok Sabha Secretariat (Digital Sansad)',
      house: 'Lok Sabha',
      documentType: 'Other',
      documentUrl: 'https://sansad.in/ls/business',
      pdfUrl: url,
      parliamentaryDate: '2026-12-30',
      publicationDate: now.slice(0, 10),
      isOfficial: true,
      isUncorrected: false,
      metadataJson: JSON.stringify({ apiEndpoint: url }),
    });

    // Also probe official Ministries list
    try {
      const mins = await fetchJson('https://sansad.in/api_ls/question/getAllMinistry');
      upsertSource(db, {
        id: 'src:sansad:ls-ministries',
        sourceKey: key,
        title: `Digital Sansad — Union Ministries Directory (${Array.isArray(mins) ? mins.length : 0} ministries)`,
        institution: 'Lok Sabha Secretariat (Digital Sansad)',
        house: 'Lok Sabha',
        documentType: 'Other',
        documentUrl: 'https://sansad.in/ls/questions/questions-and-answers',
        pdfUrl: 'https://sansad.in/api_ls/question/getAllMinistry',
        parliamentaryDate: now.slice(0, 10),
        isOfficial: true,
        isUncorrected: false,
        metadataJson: JSON.stringify({ count: Array.isArray(mins) ? mins.length : 0 }),
      });
    } catch (e) {
      logError(db, run, key, 'https://sansad.in/api_ls/question/getAllMinistry', e);
    }

    return finishRun(db, run, key, 'success', 'ls-18', '13th–18th Lok Sabha sitting calendar synced cleanly.');
  } catch (e) {
    logError(db, run, key, url, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   2. PRS LEGISLATIVE RESEARCH (SECONDARY): Live 2024–2026 Bills
   -------------------------------------------------------------------------- */
function mapPrsStatus(rawStatus, timelineText) {
  const s = `${rawStatus} ${timelineText}`.toLowerCase();
  if (s.includes('assented') || s.includes('act ') || /enacted/.test(s)) return 'Assented';
  if (s.includes('withdrawn')) return 'Withdrawn';
  if (s.includes('lapsed')) return 'Lapsed';
  if (s.includes('rejected')) return 'Rejected';
  if (s.includes('passed')) {
    const passedLs = /passed\s*\(\s*lok sabha\s*\)|passed\s+lok sabha/i.test(timelineText);
    const passedRs = /passed\s*\(\s*rajya sabha\s*\)|passed\s+rajya sabha/i.test(timelineText);
    if (passedLs && passedRs) return 'Passed by both Houses';
    if (passedRs) return 'Passed by Rajya Sabha';
    if (passedLs) return 'Passed by Lok Sabha';
    return 'Other verified status';
  }
  if (s.includes('referred') || s.includes('standing committee')) return 'Referred to Committee';
  return 'Discussed';
}

function guessBillCategory(title) {
  const t = title.toLowerCase();
  if (t.includes('constitution') && t.includes('amendment')) return 'Constitutional Amendment Bill';
  if (t.includes('appropriation') || t.includes('finance bill')) return 'Money Bill';
  if (t.includes('private')) return 'Private Members’ Bill';
  return 'Government Bill';
}

export async function syncPrsBills(db = getDb(), { limit = 60 } = {}) {
  const key = 'prs_bills';
  const run = startRun(db, key);
  const listUrl = 'https://prsindia.org/billtrack';
  try {
    const html = await fetchText(listUrl);
    const seen = new Set();
    const candidates = [];
    const re = /href="(\/billtrack\/([a-z0-9-]+))"[^>]*>([^<]+)<\/a>[\s\S]{0,420}?class="status-([a-z]+)"[^>]*>([^<]+)</gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const slug = m[2];
      if (seen.has(slug)) continue;
      if (!slug.includes('bill')) continue;
      seen.add(slug);
      candidates.push({
        slug,
        url: `https://prsindia.org${m[1]}`,
        title: stripHtml(m[3]),
        statusRaw: stripHtml(m[5]),
      });
      if (candidates.length >= limit) break;
    }

    await mapLimit(candidates, 4, async (c) => {
      try {
        const pageHtml = await fetchText(c.url);
        const textLines = pageHtml
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<[^>]+>/g, '\n')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&#039;/g, "'")
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);

        const minIdx = textLines.findIndex((l) => /^Ministry:?$/i.test(l));
        const ministryRaw = minIdx >= 0 ? textLines[minIdx + 1] || '' : '';
        const ministry = ministryRaw && !/^(Introduced|Passed|Status|Bill)/i.test(ministryRaw)
          ? (ministryRaw.startsWith('Ministry') ? ministryRaw : `Ministry of ${ministryRaw}`)
          : '';

        // Extract Introduced / Passed / Assented milestones
        const timelineEvents = [];
        let introHouse = 'Lok Sabha';
        let introDate = '';
        for (let i = 0; i < Math.min(textLines.length, 160); i++) {
          const line = textLines[i];
          if (/^(Introduced|Passed|Referred|Withdrawn|Assented|Lapsed)$/i.test(line)) {
            const next1 = textLines[i + 1] || '';
            const next2 = textLines[i + 2] || '';
            const house = /Rajya Sabha/i.test(next1) ? 'Rajya Sabha' : /Lok Sabha/i.test(next1) ? 'Lok Sabha' : 'Parliament / President';
            const dateIso = parseMonthDate(next2) || parseMonthDate(next1);
            if (dateIso) {
              if (line.toLowerCase() === 'introduced' && !introDate) {
                introHouse = house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha';
                introDate = dateIso;
              }
              timelineEvents.push({
                id: `ev-${slugify(c.slug)}-${timelineEvents.length + 1}`,
                date: dateIso,
                house,
                stageLabel: `${line} (${house})`,
                statusTag: line.toLowerCase() === 'introduced'
                  ? 'Discussed'
                  : line.toLowerCase() === 'passed'
                    ? (house === 'Rajya Sabha' ? 'Passed by Rajya Sabha' : 'Passed by Lok Sabha')
                    : line.toLowerCase() === 'assented'
                      ? 'Assented'
                      : line.toLowerCase() === 'referred'
                        ? 'Referred to Committee'
                        : line.toLowerCase() === 'withdrawn'
                          ? 'Withdrawn'
                          : 'Lapsed',
                description: `${line} in ${house} on ${dateIso} (source: PRS Legislative Research secondary summary — verify against official Bulletin/Gazette).`,
                isCompleted: true,
                sourceIds: [`src:prs:${c.slug}`],
                verificationStatus: 'unverified',
              });
            }
          }
        }

        // Extract plain summary paragraphs (first substantive paragraphs mentioning "The Bill")
        const summaryParas = textLines.filter((l) => l.length > 90 && /The Bill|seeks to|amends|introduced in/i.test(l) && !/PRS|cookie|copyright|newsletter/i.test(l)).slice(0, 3);
        const plainSummary = summaryParas.join(' ').slice(0, 720);

        // Extract PDF link (often relative ../files/bills_acts/...)
        const pdfMatches = [...new Set([...pageHtml.matchAll(/href="([^"]*bills_parliament[^"]*\.pdf)"/gi)].map((x) => x[1]))];
        const rawPdf = pdfMatches[0] || '';
        const pdfUrl = rawPdf
          ? (rawPdf.startsWith('http') ? rawPdf : new URL(rawPdf, c.url).href)
          : '';

        const yearMatch = c.title.match(/(19|20)\d{2}/);
        const introYear = introDate ? Number(introDate.slice(0, 4)) : (yearMatch ? Number(yearMatch[0]) : 2026);
        const timelineJoined = timelineEvents.map((e) => e.stageLabel).join(' | ');
        const currentStatus = mapPrsStatus(c.statusRaw, timelineJoined);
        const srcId = `src:prs:${c.slug}`;
        const billId = `prs-${c.slug}`;
        const retrievedAt = nowIso();

        upsertSource(db, {
          id: srcId,
          sourceKey: key,
          title: `${c.title} — PRS Bill Track Summary`,
          institution: 'PRS Legislative Research (Independent Secondary Research)',
          house: 'Secondary',
          documentType: 'Secondary Research',
          documentUrl: c.url,
          pdfUrl: pdfUrl || null,
          parliamentaryDate: introDate || `${introYear}-01-01`,
          publicationDate: introDate || null,
          isOfficial: false,
          isUncorrected: false,
          rawText: plainSummary || null,
          metadataJson: JSON.stringify({ prsStatus: c.statusRaw, pdfUrl }),
        });

        const category = guessBillCategory(c.title);
        const docs = [
          {
            id: `doc-prs-${c.slug}`,
            kind: 'Secondary Research Brief',
            title: `${c.title} (PRS Legislative Research)`,
            institution: 'PRS Legislative Research',
            versionLabel: c.statusRaw || 'Tracked',
            publicationDate: introDate || null,
            documentUrl: c.url,
            sha256: sha256(c.url + plainSummary),
            retrievedAt,
            isAmendedVersion: false,
            isOfficial: false,
            verificationStatus: 'unverified',
            sharedSourceId: srcId,
          },
        ];
        if (pdfUrl) {
          docs.unshift({
            id: `doc-pdf-${c.slug}`,
            kind: 'Original Bill (As Introduced)',
            title: `${c.title} — Bill Text PDF`,
            institution: `${introHouse} (via PRS mirror — verify on Digital Sansad)`,
            versionLabel: 'As Introduced / Tracked PDF',
            publicationDate: introDate || null,
            documentUrl: pdfUrl,
            sha256: sha256(pdfUrl),
            retrievedAt,
            isAmendedVersion: false,
            isOfficial: true,
            verificationStatus: 'unverified',
            sharedSourceId: srcId,
          });
        }

        const record = {
          id: billId,
          officialTitle: c.title,
          billNumber: '',
          category,
          isGovernmentBill: category !== 'Private Members’ Bill',
          introducingHouse: introHouse,
          introductionDate: introDate || `${introYear}-01-01`,
          introductionYear: introYear,
          introducingMember: ministry || 'Verify in Bill Text PDF',
          ministry,
          sessionName: introYear >= 2024 ? '18th Lok Sabha Period' : `${introYear} Parliamentary Period`,
          plainSummary: plainSummary || `Tracked by PRS Legislative Research (Status: ${c.statusRaw}). Open the linked brief or Bill PDF to review clauses.`,
          currentStatus,
          latestDevelopment: timelineEvents.length > 0
            ? `${timelineEvents[timelineEvents.length - 1].stageLabel} on ${timelineEvents[timelineEvents.length - 1].date}`
            : `Status listed as ${c.statusRaw} on PRS Bill Track`,
          fullTextUrl: pdfUrl || c.url,
          explanation: {
            whatItIsAbout: plainSummary,
            whyIntroduced: 'See Statement of Objects and Reasons in the attached Bill PDF.',
            problemAddressed: '',
            proposedChanges: plainSummary,
            lawsAffected: '',
            whoCouldBeAffected: '',
            mainProvisions: '',
            potentialImplications: '',
            statedObjectives: 'Verify directly against the official Bill PDF Statement of Objects and Reasons.',
            loklekhaAnalysis: 'Independent secondary summary sourced from PRS Legislative Research (not an official Parliament record).',
            provisionReferences: pdfUrl || c.url,
            aiAssisted: false,
            verificationStatus: 'unverified',
          },
          implications: {
            groupsAffected: '',
            rightsAndObligations: '',
            governmentResponsibilities: ministry,
            financialOrAdminImplications: '',
            implementationRequirements: '',
            explicitTextNote: 'Imported from PRS Legislative Research secondary research tracker.',
            interpretationNote: 'Always distinguish PRS secondary analysis from official Digital Sansad / Gazette records.',
            uncertaintiesNote: 'Verify final enacted status on e-Gazette / India Code before citing as law.',
            futureRulesNote: '',
            verificationStatus: 'unverified',
          },
          timeline: timelineEvents,
          amendments: [],
          committees: [],
          discussions: [],
          documents: docs,
          statusHistory: [
            {
              id: `sh-${slugify(c.slug)}`,
              timestamp: retrievedAt,
              actor: 'LokLekha Sync (prs_bills)',
              action: 'Imported secondary research record',
              detail: `Fetched from ${c.url} (PRS status: ${c.statusRaw})`,
              statusAfter: currentStatus,
            },
          ],
          publicationStatus: 'draft',
          verificationStatus: 'unverified',
          lastUpdatedAt: retrievedAt,
        };

        const existing = db.prepare(`SELECT id, last_updated_at FROM bills WHERE id = ?`).get(billId);
        db.prepare(`
          INSERT INTO bills (
            id, source_id, official_title, bill_number, category, is_government_bill,
            introducing_house, introduction_date, introduction_year, introducing_member,
            ministry, session_name, plain_summary, current_status, latest_development,
            full_text_url, data_origin, verification_status, publication_status, record_json, last_updated_at
          ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'secondary_prs', 'unverified', 'draft', ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            ministry = excluded.ministry,
            plain_summary = excluded.plain_summary,
            current_status = excluded.current_status,
            latest_development = excluded.latest_development,
            full_text_url = excluded.full_text_url,
            record_json = excluded.record_json,
            last_updated_at = excluded.last_updated_at
        `).run(
          billId,
          srcId,
          c.title,
          category,
          category !== 'Private Members’ Bill' ? 1 : 0,
          introHouse,
          record.introductionDate,
          introYear,
          record.introducingMember,
          ministry,
          record.sessionName,
          record.plainSummary,
          currentStatus,
          record.latestDevelopment,
          record.fullTextUrl,
          JSON.stringify(record),
          retrievedAt,
        );
        if (existing) run.updated++;
        else run.imported++;
        await sleep(80);
      } catch (e) {
        logError(db, run, key, c.url, e);
      }
    });

    return finishRun(db, run, key, run.errors > 0 && run.imported + run.updated === 0 ? 'failed' : (run.errors > 0 ? 'partial' : 'success'), `limit=${limit}`, `Imported latest ${run.imported + run.updated} Bills from PRS Bill Track (2024–2026 secondary research).`);
  } catch (e) {
    logError(db, run, key, listUrl, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   3. PARLIAMENT DIGITAL LIBRARY: Official Bills Register (LS & RS)
   -------------------------------------------------------------------------- */
export async function syncElibraryBills(db = getDb(), { pages = 3, pageSize = 25 } = {}) {
  const key = 'elibrary_bills';
  const run = startRun(db, key);
  try {
    let lastPage = 0;
    for (let p = 0; p < pages; p++) {
      const url = `${ELIB}/discover/search/objects?scope=${COLLECTIONS.bills}&size=${pageSize}&page=${p}&sort=dc.date.issued,DESC`;
      const d = await fetchJson(url);
      const objects = d?._embedded?.searchResult?._embedded?.objects || [];
      if (objects.length === 0) break;
      lastPage = p;

      await mapLimit(objects, 4, async (o) => {
        const idx = o?._embedded?.indexableObject;
        if (!idx?.id) return;
        const m = idx.metadata || {};
        const handleUrl = metaVal(m, 'dc.identifier.uri') || `https://elibrary.sansad.in/handle/${idx.handle}`;
        const title = metaVal(m, 'dc.title') || idx.name || 'Untitled Bill';
        const billNo = metaVal(m, 'dc.actbillno._s');
        const billTypeRaw = metaVal(m, 'dc.bill') || 'Government Bill';
        const houseRaw = metaVal(m, 'dc.house');
        const house = /rajya/i.test(houseRaw) ? 'Rajya Sabha' : 'Lok Sabha';
        const introRaw = metaVal(m, 'dc.introduction.date');
        const issuedRaw = metaVal(m, 'dc.date.issued');
        const introDate = dmyToIso(introRaw) || dmyToIso(issuedRaw) || `${issuedRaw || '2000'}-01-01`;
        const introYear = Number((introDate || issuedRaw || '0').slice(0, 4)) || 0;
        const lang = metaVal(m, 'dc.language.iso');
        const srcId = `src:elib:bill:${idx.id}`;
        const billId = `elib-bill-${idx.id.slice(0, 12)}`;

        const existingSrc = db.prepare(`SELECT pdf_url FROM sources WHERE id = ?`).get(srcId);
        const pdfUrl = existingSrc?.pdf_url || (await resolvePdfBitstream(idx._links?.bundles?.href));
        const retrievedAt = nowIso();

        upsertSource(db, {
          id: srcId,
          sourceKey: key,
          title: `${title}${billNo ? ` (Bill No. ${billNo})` : ''}`,
          institution: 'Parliament Digital Library (Official Record)',
          house,
          documentType: 'Bill Text',
          documentUrl: handleUrl,
          pdfUrl,
          parliamentaryDate: introDate,
          publicationDate: issuedRaw || null,
          isOfficial: true,
          isUncorrected: false,
          metadataJson: JSON.stringify({ handle: idx.handle, billNo, billType: billTypeRaw, lang }),
        });

        const category = /private/i.test(billTypeRaw)
          ? 'Private Members’ Bill'
          : /money/i.test(billTypeRaw)
            ? 'Money Bill'
            : /constitution/i.test(billTypeRaw)
              ? 'Constitutional Amendment Bill'
              : 'Government Bill';

        const record = {
          id: billId,
          officialTitle: title,
          billNumber: billNo,
          category,
          isGovernmentBill: category !== 'Private Members’ Bill',
          introducingHouse: house,
          introductionDate: introDate,
          introductionYear: introYear,
          introducingMember: 'See official Bill PDF',
          ministry: '',
          sessionName: `${introYear} Official Register`,
          plainSummary: `Official ${house} ${billTypeRaw} archived in the Parliament Digital Library (${introDate}${lang ? `, ${lang}` : ''}).`,
          currentStatus: 'Discussed',
          latestDevelopment: `Introduced in ${house} on ${introDate} (eLibrary archival register)`,
          fullTextUrl: pdfUrl || handleUrl,
          explanation: {
            whatItIsAbout: '',
            whyIntroduced: '',
            problemAddressed: '',
            proposedChanges: '',
            lawsAffected: '',
            whoCouldBeAffected: '',
            mainProvisions: '',
            potentialImplications: '',
            statedObjectives: 'Read the official Bill PDF from Parliament Digital Library.',
            loklekhaAnalysis: '',
            provisionReferences: handleUrl,
            aiAssisted: false,
            verificationStatus: 'unverified',
          },
          implications: {
            groupsAffected: '',
            rightsAndObligations: '',
            governmentResponsibilities: '',
            financialOrAdminImplications: '',
            implementationRequirements: '',
            explicitTextNote: 'Metadata retrieved from official Parliament Digital Library DSpace 7.4 API.',
            interpretationNote: '',
            uncertaintiesNote: 'Historical bill register in eLibrary does not publish final enacted status; verify against India Code / Gazette.',
            futureRulesNote: '',
            verificationStatus: 'unverified',
          },
          timeline: introDate
            ? [
                {
                  id: `ev-${billId}-intro`,
                  date: introDate,
                  house,
                  stageLabel: `Introduced (${house})`,
                  statusTag: 'Discussed',
                  description: `Recorded in official Parliament Digital Library Bills collection (${handleUrl}).`,
                  isCompleted: true,
                  sourceIds: [srcId],
                  verificationStatus: 'unverified',
                },
              ]
            : [],
          amendments: [],
          committees: [],
          discussions: [],
          documents: [
            {
              id: `doc-${billId}`,
              kind: 'Original Bill (As Introduced)',
              title: `${title}${billNo ? ` — Bill No. ${billNo}` : ''}`,
              institution: 'Parliament Digital Library',
              versionLabel: lang || 'Official PDF',
              publicationDate: introDate || null,
              documentUrl: pdfUrl || handleUrl,
              sha256: sha256(srcId + (pdfUrl || handleUrl)),
              retrievedAt,
              isAmendedVersion: false,
              isOfficial: true,
              verificationStatus: 'unverified',
              sharedSourceId: srcId,
            },
          ],
          statusHistory: [
            {
              id: `sh-${billId}`,
              timestamp: retrievedAt,
              actor: 'LokLekha Sync (elibrary_bills)',
              action: 'Imported official bill metadata',
              detail: `Handle ${idx.handle}`,
              statusAfter: 'Discussed',
            },
          ],
          publicationStatus: 'draft',
          verificationStatus: 'unverified',
          lastUpdatedAt: retrievedAt,
        };

        const existed = db.prepare(`SELECT id FROM bills WHERE id = ?`).get(billId);
        db.prepare(`
          INSERT INTO bills (
            id, source_id, official_title, bill_number, category, is_government_bill,
            introducing_house, introduction_date, introduction_year, introducing_member,
            ministry, session_name, plain_summary, current_status, latest_development,
            full_text_url, data_origin, verification_status, publication_status, record_json, last_updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, 'Discussed', ?, ?, 'official', 'unverified', 'draft', ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            full_text_url = excluded.full_text_url,
            record_json = excluded.record_json,
            last_updated_at = excluded.last_updated_at
        `).run(
          billId,
          srcId,
          title,
          billNo,
          category,
          category !== 'Private Members’ Bill' ? 1 : 0,
          house,
          introDate,
          introYear,
          record.introducingMember,
          record.sessionName,
          record.plainSummary,
          record.latestDevelopment,
          record.fullTextUrl,
          JSON.stringify(record),
          retrievedAt,
        );
        if (existed) run.updated++;
        else run.imported++;
      });
      await sleep(150);
    }
    return finishRun(db, run, key, 'success', `page=${lastPage}`, 'Official LS & RS historical Bills indexed from eLibrary DSpace 7.4 (latest year in this collection is 2013; 2024–2026 Bills supplemented via PRS secondary research).');
  } catch (e) {
    logError(db, run, key, `${ELIB}/discover/search/objects`, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   4. PARLIAMENT DIGITAL LIBRARY: 2026 Questions & Answers (Part 1)
   -------------------------------------------------------------------------- */
export async function syncElibraryQuestions(db = getDb(), { pages = 6, pageSize = 50 } = {}) {
  const key = 'elibrary_questions';
  const run = startRun(db, key);
  try {
    let lastPage = 0;
    for (let p = 0; p < pages; p++) {
      const url = `${ELIB}/discover/search/objects?scope=${COLLECTIONS.questions}&f.dateIssued=%5B2026%20TO%202026%5D,equals&size=${pageSize}&page=${p}&sort=dc.date.issued,DESC`;
      const d = await fetchJson(url);
      const objects = d?._embedded?.searchResult?._embedded?.objects || [];
      if (objects.length === 0) break;
      lastPage = p;

      await mapLimit(objects, 4, async (o) => {
        const idx = o?._embedded?.indexableObject;
        if (!idx?.id) return;
        const m = idx.metadata || {};
        const handleUrl = metaVal(m, 'dc.identifier.uri') || `https://elibrary.sansad.in/handle/${idx.handle}`;
        const dateIso = metaVal(m, 'dc.date.issued').slice(0, 10);
        const lsNo = metaVal(m, 'dc.identifier.loksabhanumber');
        const sessRom = metaVal(m, 'dc.identifier.sessionnumber');
        const qNo = metaVal(m, 'dc.identifier.questionnumber');
        const qTypeRaw = metaVal(m, 'dc.identifier.questiontype');
        const qType = /starred/i.test(qTypeRaw) && !/unstarred/i.test(qTypeRaw) ? 'Starred' : 'Unstarred';
        const members = metaAll(m, 'dc.contributor.members').join(', ');
        const ministry = metaVal(m, 'dc.relation.ministry');
        const subject = metaVal(m, 'dc.title') || idx.name || 'Parliamentary Question';
        const sessionLabel = lsNo ? `${lsNo}th Lok Sabha · Session ${sessRom || '—'}` : 'Parliamentary Session';
        const srcId = `src:elib:q:${idx.id}`;
        const qId = `elib-q-${idx.id.slice(0, 14)}`;

        const existingSrc = db.prepare(`SELECT pdf_url FROM sources WHERE id = ?`).get(srcId);
        const pdfUrl = existingSrc?.pdf_url || (await resolvePdfBitstream(idx._links?.bundles?.href));
        const retrievedAt = nowIso();

        upsertSource(db, {
          id: srcId,
          sourceKey: key,
          title: `${qType} Q.${qNo || '—'}: ${subject}`,
          institution: 'Parliament Digital Library (Official Record)',
          house: 'Lok Sabha',
          documentType: 'Questions & Answers',
          documentUrl: handleUrl,
          pdfUrl,
          parliamentaryDate: dateIso,
          publicationDate: metaVal(m, 'dc.date.available').slice(0, 10) || dateIso,
          isOfficial: true,
          isUncorrected: false,
          metadataJson: JSON.stringify({ handle: idx.handle, qNo, qType, lsNo, sessRom, ministry }),
        });

        const existed = db.prepare(`SELECT id FROM questions WHERE id = ?`).get(qId);
        db.prepare(`
          INSERT INTO questions (
            id, source_id, house, date_iso, session_label, lok_sabha_no, question_number,
            question_type, asked_by, ministry, subject, question_text, ministerial_answer,
            document_url, pdf_url, verification_status, retrieved_at
          ) VALUES (?, ?, 'Lok Sabha', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', ?)
          ON CONFLICT(id) DO UPDATE SET
            pdf_url = COALESCE(excluded.pdf_url, questions.pdf_url),
            retrieved_at = excluded.retrieved_at
        `).run(
          qId,
          srcId,
          dateIso,
          sessionLabel,
          lsNo,
          qNo,
          qType,
          members || 'See official Q&A PDF',
          ministry || 'See official Q&A PDF',
          subject,
          subject,
          pdfUrl
            ? 'Official question & ministerial reply available in attached Lok Sabha Secretariat PDF.'
            : 'Open the Parliament Digital Library handle link to view the official Q&A document.',
          handleUrl,
          pdfUrl,
          retrievedAt,
        );
        if (existed) run.updated++;
        else run.imported++;
      });
      await sleep(150);
    }
    return finishRun(db, run, key, 'success', `page=${lastPage}`, '2026 18th Lok Sabha Starred & Unstarred Q&A metadata + PDF links imported from eLibrary.');
  } catch (e) {
    logError(db, run, key, `${ELIB}/discover/search/objects`, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   5. PARLIAMENT DIGITAL LIBRARY: Debates, Uncorrected Debates & Bulletins
   -------------------------------------------------------------------------- */
export async function syncElibraryDebates(db = getDb(), { part2Pages = 3, pageSize = 50 } = {}) {
  const key = 'elibrary_debates';
  const run = startRun(db, key);
  try {
    const ingestBatch = async (collectionUuid, filter2026, pages, docType, classification, isUncorrected, label) => {
      for (let p = 0; p < pages; p++) {
        const filterPart = filter2026 ? '&f.dateIssued=%5B2026%20TO%202026%5D,equals' : '';
        const url = `${ELIB}/discover/search/objects?scope=${collectionUuid}${filterPart}&size=${pageSize}&page=${p}&sort=dc.date.issued,DESC`;
        const d = await fetchJson(url);
        const objects = d?._embedded?.searchResult?._embedded?.objects || [];
        if (objects.length === 0) break;

        await mapLimit(objects, 4, async (o) => {
          const idx = o?._embedded?.indexableObject;
          if (!idx?.id) return;
          const m = idx.metadata || {};
          const handleUrl = metaVal(m, 'dc.identifier.uri') || `https://elibrary.sansad.in/handle/${idx.handle}`;
          const dateIso = metaVal(m, 'dc.date.issued').slice(0, 10);
          const lsNo = metaVal(m, 'dc.identifier.loksabhanumber');
          const sessRom = metaVal(m, 'dc.identifier.sessionnumber');
          const debateType = metaVal(m, 'dc.type.debate') || metaVal(m, 'dc.type') || label;
          const title = metaVal(m, 'dc.title') || idx.name || label;
          const participants = metaAll(m, 'dc.contributor.members');
          const sessionLabel = lsNo ? `${lsNo}th Lok Sabha · Session ${sessRom || '—'}` : 'Parliamentary Session';
          const srcId = `src:elib:deb:${idx.id}`;
          const debId = `elib-deb-${idx.id.slice(0, 14)}`;

          const existingSrc = db.prepare(`SELECT pdf_url FROM sources WHERE id = ?`).get(srcId);
          const pdfUrl = existingSrc?.pdf_url || (await resolvePdfBitstream(idx._links?.bundles?.href));
          const retrievedAt = nowIso();

          upsertSource(db, {
            id: srcId,
            sourceKey: key,
            title,
            institution: 'Parliament Digital Library (Official Record)',
            house: 'Lok Sabha',
            documentType: docType,
            documentUrl: handleUrl,
            pdfUrl,
            parliamentaryDate: dateIso,
            publicationDate: metaVal(m, 'dc.date.available').slice(0, 10) || dateIso,
            isOfficial: true,
            isUncorrected,
            metadataJson: JSON.stringify({ handle: idx.handle, debateType, lsNo, sessRom }),
          });

          const existed = db.prepare(`SELECT id FROM debates WHERE id = ?`).get(debId);
          db.prepare(`
            INSERT INTO debates (
              id, source_id, house, date_iso, session_label, lok_sabha_no, debate_type,
              classification, title, participants_json, summary, document_url, pdf_url,
              is_uncorrected, verification_status, retrieved_at
            ) VALUES (?, ?, 'Lok Sabha', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', ?)
            ON CONFLICT(id) DO UPDATE SET
              pdf_url = COALESCE(excluded.pdf_url, debates.pdf_url),
              retrieved_at = excluded.retrieved_at
          `).run(
            debId,
            srcId,
            dateIso,
            sessionLabel,
            lsNo,
            debateType,
            classification,
            title,
            JSON.stringify(participants),
            isUncorrected
              ? 'Official uncorrected full-day Lok Sabha debate PDF (not yet edited/final record).'
              : `Official ${debateType} record indexed from Parliament Digital Library.`,
            handleUrl,
            pdfUrl,
            isUncorrected ? 1 : 0,
            retrievedAt,
          );
          if (existed) run.updated++;
          else run.imported++;
        });
        await sleep(150);
      }
    };

    await ingestBatch(COLLECTIONS.debatesPart2, true, part2Pages, 'Official Synopsis', 'Debate synopsis', false, 'Part 2 Debate');
    await ingestBatch(COLLECTIONS.uncorrectedDebates, false, 1, 'Uncorrected Debate', 'Uncorrected debate', true, 'Uncorrected Debate');
    await ingestBatch(COLLECTIONS.bulletin1, false, 1, 'Bulletin', 'Other parliamentary record', false, 'Lok Sabha Bulletin I');
    await ingestBatch(COLLECTIONS.bulletin2, false, 1, 'Bulletin', 'Other parliamentary record', false, 'Lok Sabha Bulletin II');

    return finishRun(db, run, key, 'success', 'part2+ucd+b1+b2', 'Official 2026 Part 2 Debates, Uncorrected full-day debate PDFs (through Dec 2026), and Bulletins I & II indexed.');
  } catch (e) {
    logError(db, run, key, `${ELIB}/discover/search/objects`, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   6. PARLIAMENT DIGITAL LIBRARY: Standing Committee Reports (2026)
   -------------------------------------------------------------------------- */
export async function syncElibraryCommittees(db = getDb(), { pages = 2, pageSize = 50 } = {}) {
  const key = 'elibrary_committees';
  const run = startRun(db, key);
  try {
    for (let p = 0; p < pages; p++) {
      const url = `${ELIB}/discover/search/objects?scope=${COLLECTIONS.committeeReports}&f.dateIssued=%5B2026%20TO%202026%5D,equals&size=${pageSize}&page=${p}&sort=dc.date.issued,DESC`;
      const d = await fetchJson(url);
      const objects = d?._embedded?.searchResult?._embedded?.objects || [];
      if (objects.length === 0) break;

      await mapLimit(objects, 4, async (o) => {
        const idx = o?._embedded?.indexableObject;
        if (!idx?.id) return;
        const m = idx.metadata || {};
        const handleUrl = metaVal(m, 'dc.identifier.uri') || `https://elibrary.sansad.in/handle/${idx.handle}`;
        const dateIso = metaVal(m, 'dc.date.issued').slice(0, 10);
        const lsNo = metaVal(m, 'dc.identifier.loksabhanumber');
        const repNo = metaVal(m, 'dc.identifier.reportnumber');
        const comm = metaVal(m, 'dc.contributor.committeename');
        const lang = metaVal(m, 'dc.language.iso');
        const title = metaVal(m, 'dc.title') || idx.name || 'Committee Report';
        const houseRaw = metaVal(m, 'dc.house');
        const house = /rajya/i.test(houseRaw) ? 'Rajya Sabha' : 'Lok Sabha';
        const minMatch = title.match(/Ministry of [A-Za-z\s,&\-]+/);
        const ministry = minMatch ? minMatch[0].replace(/[.,]+$/, '').trim() : '';
        const srcId = `src:elib:comm:${idx.id}`;
        const commId = `elib-comm-${idx.id.slice(0, 14)}`;

        const existingSrc = db.prepare(`SELECT pdf_url FROM sources WHERE id = ?`).get(srcId);
        const pdfUrl = existingSrc?.pdf_url || (await resolvePdfBitstream(idx._links?.bundles?.href));
        const retrievedAt = nowIso();

        upsertSource(db, {
          id: srcId,
          sourceKey: key,
          title,
          institution: comm || 'Parliamentary Committee (Official Record)',
          house,
          documentType: 'Committee Report',
          documentUrl: handleUrl,
          pdfUrl,
          parliamentaryDate: dateIso,
          publicationDate: metaVal(m, 'dc.date.available').slice(0, 10) || dateIso,
          isOfficial: true,
          isUncorrected: false,
          metadataJson: JSON.stringify({ handle: idx.handle, comm, repNo, lang }),
        });

        const existed = db.prepare(`SELECT id FROM committee_reports WHERE id = ?`).get(commId);
        db.prepare(`
          INSERT INTO committee_reports (
            id, source_id, house, committee_name, report_number, date_iso, lok_sabha_no,
            title, ministry, document_url, pdf_url, language, verification_status, retrieved_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', ?)
          ON CONFLICT(id) DO UPDATE SET
            pdf_url = COALESCE(excluded.pdf_url, committee_reports.pdf_url),
            retrieved_at = excluded.retrieved_at
        `).run(commId, srcId, house, comm, repNo, dateIso, lsNo, title, ministry, handleUrl, pdfUrl, lang, retrievedAt);
        if (existed) run.updated++;
        else run.imported++;
      });
      await sleep(150);
    }
    return finishRun(db, run, key, 'success', `pages=${pages}`, '2026 Standing & Joint Committee reports imported with official PDF links.');
  } catch (e) {
    logError(db, run, key, `${ELIB}/discover/search/objects`, e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   7. INDIA CODE (DSpace 9.1): Enacted Acts for Verification & Cross-Linking
   -------------------------------------------------------------------------- */
export async function syncIndiaCodeActs(db = getDb(), { pages = 2, pageSize = 25 } = {}) {
  const key = 'indiacode_acts';
  const run = startRun(db, key);
  try {
    for (let p = 0; p < pages; p++) {
      const url = `https://indiacode.gov.in/server/api/discover/search/objects?query=Act%202025&size=${pageSize}&page=${p}`;
      const d = await fetchJson(url);
      const objects = d?._embedded?.searchResult?._embedded?.objects || [];
      if (objects.length === 0) break;

      for (const o of objects) {
        const idx = o?._embedded?.indexableObject;
        if (!idx?.id) continue;
        const m = idx.metadata || {};
        const title = metaVal(m, 'dc.title') || idx.name || '';
        if (!title) continue;
        const actNo = metaVal(m, 'dc.identifier.act_number');
        const actYear = Number(metaVal(m, 'dc.date.act_year')) || null;
        const enactDate = metaVal(m, 'dc.date.enact_date');
        const ministry = metaVal(m, 'dc.identifier.ministry_name');
        const dept = metaVal(m, 'dc.identifier.department_name');
        const state = metaVal(m, 'dc.identifier.state_name') || 'Central / Union';
        const docUrl = `https://indiacode.gov.in/handle/${idx.handle}`;
        const existed = db.prepare(`SELECT id FROM enacted_acts WHERE id = ?`).get(idx.id);
        db.prepare(`
          INSERT INTO enacted_acts (id, handle, title, act_number, act_year, enact_date, ministry, department, jurisdiction, document_url, retrieved_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET title = excluded.title, retrieved_at = excluded.retrieved_at
        `).run(idx.id, idx.handle, title, actNo, actYear, enactDate, ministry, dept, state, docUrl, nowIso());
        if (existed) run.updated++;
        else run.imported++;
      }
      await sleep(150);
    }
    return finishRun(db, run, key, 'success', `pages=${pages}`, 'Enacted Acts indexed from India Code DSpace 9.1 API.');
  } catch (e) {
    logError(db, run, key, 'https://indiacode.gov.in/server/api', e);
    return finishRun(db, run, key, 'failed');
  }
}

/* --------------------------------------------------------------------------
   8. DETERMINISTIC DAILY BRIEFING BUILDER (strictly from real imported rows)
   -------------------------------------------------------------------------- */
export function buildDailyBriefingsFromDb(db = getDb()) {
  const key = 'briefing_builder';
  const run = startRun(db, key);
  try {
    // Only build briefings for verified dates that ACTUALLY have imported Q&As, Debates, or Committee Reports
    const dateRows = db
      .prepare(`
        SELECT date_iso FROM (
          SELECT date_iso FROM questions WHERE date_iso IS NOT NULL AND date_iso != ''
          UNION
          SELECT date_iso FROM debates WHERE date_iso IS NOT NULL AND date_iso != ''
          UNION
          SELECT date_iso FROM committee_reports WHERE date_iso IS NOT NULL AND date_iso != ''
        )
        ORDER BY date_iso DESC
        LIMIT 25
      `)
      .all();

    for (const { date_iso: date } of dateRows) {
      const sitting = db.prepare(`SELECT session_id, status FROM sitting_dates WHERE date_iso = ? LIMIT 1`).get(date);
      const sess = sitting ? db.prepare(`SELECT session_label FROM sessions WHERE id = ?`).get(sitting.session_id) : null;
      const qs = db.prepare(`SELECT * FROM questions WHERE date_iso = ? ORDER BY CAST(question_number AS INTEGER) ASC`).all(date);
      const debs = db.prepare(`SELECT * FROM debates WHERE date_iso = ? ORDER BY is_uncorrected DESC, id ASC`).all(date);
      const comms = db.prepare(`SELECT * FROM committee_reports WHERE date_iso = ?`).all(date);
      const billsOnDate = db.prepare(`SELECT * FROM bills WHERE introduction_date = ?`).all(date);

      if (qs.length === 0 && debs.length === 0 && comms.length === 0 && billsOnDate.length === 0) {
        run.skipped++;
        continue;
      }

      const sourceIds = new Set([
        ...qs.map((x) => x.source_id),
        ...debs.map((x) => x.source_id),
        ...comms.map((x) => x.source_id),
        ...billsOnDate.map((x) => x.source_id),
      ].filter(Boolean));

      const sources = [];
      for (const sid of sourceIds) {
        const s = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sid);
        if (!s) continue;
        sources.push({
          id: s.id,
          title: s.title,
          institution: s.institution,
          house: s.house,
          documentType: s.document_type,
          documentUrl: s.pdf_url || s.document_url,
          parliamentaryDate: s.parliamentary_date || date,
          publicationDate: s.publication_date,
          retrievedAt: s.retrieved_at,
          currentVersion: s.version,
          sha256: s.sha256,
          verificationStatus: s.verification_status,
          rawText: s.raw_text || undefined,
          isUncorrectedRecord: Boolean(s.is_uncorrected),
          versions: [
            {
              version: s.version,
              sha256: s.sha256,
              recordedAt: s.retrieved_at,
              documentUrl: s.pdf_url || s.document_url,
              note: `Imported from ${s.institution}`,
            },
          ],
        });
      }

      const sessionName =
        sess?.session_label ||
        debs[0]?.session_label ||
        qs[0]?.session_label ||
        '18th Lok Sabha Period';

      const lsDocs = sources.filter((s) => s.house === 'Lok Sabha' || s.house === 'Both Houses').length;
      const rsDocs = sources.filter((s) => s.house === 'Rajya Sabha' || s.house === 'Both Houses').length;
      const now = nowIso();

      const keyDevelopments = [
        ...debs.slice(0, 6).map((d) => ({
          id: `dev-${d.id}`,
          house: d.house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha',
          date,
          headline: d.title.slice(0, 110),
          whatHappened: d.summary || `Indexed ${d.debate_type} record (${d.classification}).`,
          participants: JSON.parse(d.participants_json || '[]'),
          whyItMatters: 'Open the attached official Parliament Digital Library PDF to review complete floor remarks and verified details.',
          sourceIds: d.source_id ? [d.source_id] : [],
          verificationStatus: 'unverified',
          aiAssisted: false,
        })),
        ...comms.slice(0, 4).map((c) => ({
          id: `dev-${c.id}`,
          house: c.house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha',
          date,
          headline: `${c.committee_name || 'Parliamentary Committee'} Report${c.report_number ? ` #${c.report_number}` : ''}`,
          whatHappened: c.title,
          participants: c.committee_name ? [c.committee_name] : [],
          whyItMatters: 'Standing Committee reports evaluate ministry budgets, action-taken replies, and policy implementation.',
          sourceIds: c.source_id ? [c.source_id] : [],
          verificationStatus: 'unverified',
          aiAssisted: false,
        })),
      ];

      const discussions = debs.slice(0, 8).map((d) => ({
        id: `disc-${d.id}`,
        house: d.house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha',
        topic: d.title,
        whatWasDiscussed: d.summary || `Official ${d.debate_type} (${d.classification}).`,
        documentedPositions: 'Read the linked official PDF for verbatim positions attributed to participating members.',
        participants: JSON.parse(d.participants_json || '[]'),
        governmentResponse: 'Consult official record PDF.',
        unresolved: d.is_uncorrected ? 'Record is uncorrected; final edited debate pending publication.' : '',
        sourceIds: d.source_id ? [d.source_id] : [],
        verificationStatus: 'unverified',
        aiAssisted: false,
      }));

      const questions = qs.map((q) => ({
        id: q.id,
        house: q.house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha',
        date: q.date_iso,
        questionNumber: q.question_number || '—',
        questionType: q.question_type === 'Starred' ? 'Starred' : 'Unstarred',
        askedBy: q.asked_by || 'See official PDF',
        ministry: q.ministry || 'See official PDF',
        questionText: q.subject || q.question_text,
        ministerialAnswer: q.ministerial_answer,
        sourceIds: q.source_id ? [q.source_id] : [],
        verificationStatus: 'unverified',
      }));

      const bills = billsOnDate.map((b) => ({
        id: `ba-${b.id}`,
        billName: b.official_title,
        house: b.introducing_house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha',
        stage: b.current_status === 'Assented' ? 'President Assent' : b.current_status === 'Passed by Lok Sabha' ? 'Passed by Lok Sabha' : b.current_status === 'Passed by Rajya Sabha' ? 'Passed by Rajya Sabha' : b.current_status === 'Passed by both Houses' ? 'Passed by Both Houses' : 'Introduced',
        dateActivity: b.latest_development || `Recorded on ${date}`,
        ministryOrMember: b.ministry || b.introducing_member || 'Verify in Bill PDF',
        documentUrl: b.full_text_url,
        historyUrl: `/bills/${b.id}`,
        sourceIds: b.source_id ? [b.source_id] : [],
        verificationStatus: 'unverified',
      }));

      const parts = [];
      if (qs.length) parts.push(`${qs.length} Q&A record(s)`);
      if (debs.length) parts.push(`${debs.length} debate/bulletin record(s)`);
      if (comms.length) parts.push(`${comms.length} committee report(s)`);
      if (billsOnDate.length) parts.push(`${billsOnDate.length} bill milestone(s)`);
      const summary = `Source-backed draft assembled from ${parts.join(', ')} indexed for ${date}. Human verification pending before publication.`;

      const report = {
        date,
        sessionName,
        summary,
        publicationStatus: 'draft_generated',
        verificationStatus: 'unverified',
        lastUpdatedAt: now,
        reviewedBy: null,
        publishedAt: null,
        houses: {
          'Lok Sabha': {
            house: 'Lok Sabha',
            sittingStatus: sitting ? 'sitting' : (lsDocs > 0 ? 'sitting' : 'unknown'),
            sessionNote: sessionName,
            businessSummary: lsDocs > 0 ? `${lsDocs} official Lok Sabha document(s) attached for this date.` : 'No Lok Sabha documents imported for this date yet.',
            documentsPublished: lsDocs,
            statusNote: lsDocs > 0 ? 'Draft assembled from Parliament Digital Library metadata & PDFs.' : 'Not yet collected by LokLekha.',
          },
          'Rajya Sabha': {
            house: 'Rajya Sabha',
            sittingStatus: rsDocs > 0 ? 'sitting' : 'unknown',
            sessionNote: rsDocs > 0 ? 'Rajya Sabha records attached' : '',
            businessSummary: rsDocs > 0 ? `${rsDocs} Rajya Sabha record(s) attached for this date.` : 'Rajya Sabha daily sitting records pending connector access (sansad.in/rs header quirk).',
            documentsPublished: rsDocs,
            statusNote: rsDocs > 0 ? 'Records linked via eLibrary / secondary sources.' : 'Not yet collected by LokLekha.',
          },
        },
        keyDevelopments,
        discussions,
        questions,
        bills,
        citizenImplications: [],
        upcomingBusiness: [],
        sources,
        revisions: [
          {
            id: `rev-${date}`,
            timestamp: now,
            actor: 'LokLekha Briefing Builder',
            action: 'Draft generated from imported records',
            detail: summary,
            statusAfter: 'draft_generated',
          },
        ],
        reviewNotes: [
          'This briefing draft is deterministically aggregated from real imported metadata & PDF links — zero AI-fabricated claims.',
          'Review each item against its linked official PDF before marking Verified & Published.',
        ],
      };

      const existed = db.prepare(`SELECT date_iso FROM briefings WHERE date_iso = ?`).get(date);
      db.prepare(`
        INSERT INTO briefings (date_iso, session_name, summary, publication_status, verification_status, last_updated_at, report_json)
        VALUES (?, ?, ?, 'draft_generated', 'unverified', ?, ?)
        ON CONFLICT(date_iso) DO UPDATE SET
          session_name = excluded.session_name,
          summary = excluded.summary,
          last_updated_at = excluded.last_updated_at,
          report_json = CASE WHEN briefings.publication_status = 'published' THEN briefings.report_json ELSE excluded.report_json END
      `).run(date, sessionName, summary, now, JSON.stringify(report));
      if (existed) run.updated++;
      else run.imported++;
    }

    return finishRun(db, run, key, 'success', `dates=${dateRows.length}`, `Generated/updated ${run.imported + run.updated} source-backed daily briefing drafts from real imported sitting records.`);
  } catch (e) {
    logError(db, run, key, 'local://briefing_builder', e);
    return finishRun(db, run, key, 'failed');
  }
}

export async function runSourceSync(sourceKey, db = getDb()) {
  switch (sourceKey) {
    case 'sansad_sessions':
      return syncSansadSessions(db);
    case 'prs_bills':
      return syncPrsBills(db);
    case 'elibrary_bills':
      return syncElibraryBills(db);
    case 'elibrary_questions':
      return syncElibraryQuestions(db);
    case 'elibrary_debates':
      return syncElibraryDebates(db);
    case 'elibrary_committees':
      return syncElibraryCommittees(db);
    case 'indiacode_acts':
      return syncIndiaCodeActs(db);
    case 'briefing_builder':
      return buildDailyBriefingsFromDb(db);
    default:
      throw new Error(`Unknown source key: ${sourceKey}`);
  }
}

export async function runFullSync(db = getDb()) {
  const results = [];
  for (const key of [
    'sansad_sessions',
    'prs_bills',
    'elibrary_bills',
    'elibrary_questions',
    'elibrary_debates',
    'elibrary_committees',
    'indiacode_acts',
    'briefing_builder',
  ]) {
    results.push(await runSourceSync(key, db));
  }
  return { results, counts: getExactCounts(db) };
}
