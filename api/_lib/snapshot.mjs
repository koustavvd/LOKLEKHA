import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_PATH = join(__dirname, '..', '_data', 'snapshot.json');

let _snapshot = null;
let _sessionsById = null;
let _sittingByDate = null;
let _briefingByDate = null;
let _billsById = null;
let _calBounds = null;

export function getSnapshot() {
  if (_snapshot) return _snapshot;
  const raw = readFileSync(SNAPSHOT_PATH, 'utf8');
  const data = JSON.parse(raw);

  _sessionsById = new Map();
  for (const s of data.sessions || []) _sessionsById.set(s.id, s);

  _sittingByDate = new Map();
  let minD = null;
  let maxD = null;
  for (const sd of data.sittingDates || []) {
    if (!minD || sd.date_iso < minD) minD = sd.date_iso;
    if (!maxD || sd.date_iso > maxD) maxD = sd.date_iso;
    if (!_sittingByDate.has(sd.date_iso)) _sittingByDate.set(sd.date_iso, sd);
  }
  _calBounds = { min_d: minD, max_d: maxD };

  _briefingByDate = new Map();
  for (const b of data.briefings || []) _briefingByDate.set(b.date_iso, b);

  _billsById = new Map();
  for (const bill of data.bills || []) _billsById.set(bill.id, bill);

  _snapshot = data;
  return _snapshot;
}

export function getIndexes() {
  const snapshot = getSnapshot();
  return {
    snapshot,
    sessionsById: _sessionsById,
    sittingByDate: _sittingByDate,
    briefingByDate: _briefingByDate,
    billsById: _billsById,
    calBounds: _calBounds,
  };
}

export function getTodayIst() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function toInt(v, fallback, min = 1, max = 500) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

export function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body.trim() ? JSON.parse(req.body) : {};
  }
  if (Buffer.isBuffer(req.body)) {
    const str = req.body.toString('utf8');
    return str.trim() ? JSON.parse(str) : {};
  }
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
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function buildDateBriefingResponse(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { status: 400, body: { error: 'Invalid date format. Expected YYYY-MM-DD.' } };
  }

  const { snapshot, sessionsById, sittingByDate, briefingByDate, calBounds } = getIndexes();
  const todayIst = getTodayIst();
  const availableDates = snapshot.briefings.map((b) => b.date_iso);

  const sd = sittingByDate.get(date) || null;
  const session = sd ? sessionsById.get(sd.session_id) || null : null;
  const row = briefingByDate.get(date) || null;

  const qCount = snapshot.questions.filter((q) => q.date_iso === date).length;
  const dCount = snapshot.debates.filter((d) => d.date_iso === date).length;
  const cCount = snapshot.committeeReports.filter((c) => c.date_iso === date).length;
  const bCount = snapshot.bills.filter((b) => b.introduction_date === date).length;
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
    dayState = sd ? 'future_scheduled' : 'future_date';
    stateMessage = sd
      ? `Scheduled sitting date (${session?.session_label || 'Parliamentary Session'}) — proceedings have not occurred yet.`
      : 'This date is in the future — no parliamentary sitting has occurred yet.';
  } else if (sd) {
    dayState = 'not_collected';
    stateMessage = `Official Lok Sabha calendar lists ${session?.session_label || 'Parliamentary Session'} as a sitting day on ${date}, but records for this date have not yet been collected by LokLekha.`;
  } else if (calBounds.min_d && calBounds.max_d && date >= calBounds.min_d && date <= calBounds.max_d && !hasAnyRows) {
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
      isOfficialSitting: Boolean(sd),
      sessionLabel: session?.session_label || null,
      sessionPeriod: session?.period_text || null,
      recordCounts: {
        questions: qCount,
        debates: dCount,
        committeeReports: cCount,
        bills: bCount,
      },
      availableDates,
      report: row ? row.report : null,
    },
  };
}
