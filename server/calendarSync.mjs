import { getDb } from './db.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 LokLekhaCivicIndexer/1.0';

function getTodayIst() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function dmyToIso(dmy) {
  const m = String(dmy || '').trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function parseMonthDate(str) {
  const months = {
    jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
    apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
    aug: '08', august: '08', sep: '09', sept: '09', september: '09',
    oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12',
  };
  const m = String(str || '').trim().match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(20\d{2})/);
  if (m && months[m[2].toLowerCase()]) {
    return `${m[3]}-${months[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`;
  }
  const m2 = String(str || '').trim().match(/([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})/);
  if (m2 && months[m2[1].toLowerCase()]) {
    return `${m2[3]}-${months[m2[1].toLowerCase()]}-${m2[2].padStart(2, '0')}`;
  }
  return null;
}

/**
 * Safely upsert a calendar row:
 * - Deduplicates on (house, date).
 * - NEVER deletes or overwrites past verified sitting rows (date < todayIST).
 * - Only updates existing future 'scheduled' rows if session metadata changed.
 */
function upsertCalendarRow(db, todayIst, { house, sessionName, date, status, sittingTime, sourceUrl }) {
  const now = new Date().toISOString();
  const existing = db
    .prepare(`SELECT id, status, session_name, sitting_time, source_url FROM session_calendar WHERE house = ? AND date = ?`)
    .get(house, date);

  if (!existing) {
    db.prepare(`
      INSERT INTO session_calendar (house, session_name, date, status, sitting_time, source_url, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(house, sessionName, date, status, sittingTime || null, sourceUrl, now);
    return 'added';
  }

  // Never overwrite past verified records!
  if (date < todayIst) return 'skipped';

  // Only update future scheduled rows if officially revised
  if (
    existing.status === 'scheduled' &&
    (existing.session_name !== sessionName ||
      existing.sitting_time !== (sittingTime || null) ||
      existing.status !== status ||
      existing.source_url !== sourceUrl)
  ) {
    db.prepare(`
      UPDATE session_calendar
      SET session_name = ?, status = ?, sitting_time = ?, source_url = ?, updated_at = ?
      WHERE id = ?
    `).run(sessionName, status, sittingTime || null, sourceUrl, now, existing.id);
    return 'updated';
  }

  return 'skipped';
}

function logIngestion(db, { sourceUrl, rowsAdded, rowsUpdated, errorMessage = null }) {
  db.prepare(`
    INSERT INTO ingestion_logs (timestamp, job_name, source_url, rows_added, rows_updated, error_message)
    VALUES (?, 'sync-calendar', ?, ?, ?, ?)
  `).run(new Date().toISOString(), sourceUrl, rowsAdded, rowsUpdated, errorMessage);
}

/** Parse commencement notices from official HTML text conservatively (only explicit date matches) */
function extractCommencementNotices(html, sourceUrl, defaultHouse) {
  const text = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

  const found = [];
  const re = /(Commencement of the\s+[\w\s()\-]+?(?:Session)[^.]{0,160})/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const snippet = m[1].trim();
    const house = /Rajya Sabha/i.test(snippet)
      ? 'Rajya Sabha'
      : /Lok Sabha/i.test(snippet)
        ? 'Lok Sabha'
        : defaultHouse;
    const dMatch = snippet.match(/(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+,?\s+20\d{2}|[A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+20\d{2}|\d{1,2}[/-]\d{1,2}[/-]20\d{2})/);
    const iso = dMatch ? (parseMonthDate(dMatch[1]) || dmyToIso(dMatch[1])) : null;
    if (iso && iso >= '2026-12-01') {
      found.push({
        house,
        sessionName: snippet.slice(0, 90),
        date: iso,
        status: 'scheduled',
        sittingTime: '11:00 AM',
        sourceUrl,
      });
    }
  }
  return found;
}

export async function syncSessionCalendar(db = getDb()) {
  const todayIst = getTodayIst();
  const report = [];

  // 1. Official Digital Sansad LS structured API (most reliable!)
  const lsApiUrl = 'https://sansad.in/api_ls/business/AllLoksabhaAndSessionDates';
  try {
    const res = await fetch(lsApiUrl, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    let added = 0;
    let updated = 0;
    const ls18 = (Array.isArray(data) ? data : []).find((x) => Number(x.loksabha) === 18);
    for (const sess of ls18?.sessions || []) {
      const sLabel = `18th Lok Sabha · Session ${sess.sessionNo}`;
      const period = Array.isArray(sess.sessionPeriod) ? sess.sessionPeriod.join(', ') : '';
      const fullName = Number(sess.sessionNo) === 9 ? `${sLabel}, Winter Session 2026` : `${sLabel}${period ? ` (${period})` : ''}`;
      for (const rawDate of sess.dates || []) {
        const iso = dmyToIso(rawDate);
        if (!iso || iso < '2026-12-01') continue; // keep session_calendar lightweight (active & upcoming sessions)
        const outcome = upsertCalendarRow(db, todayIst, {
          house: 'Lok Sabha',
          sessionName: fullName,
          date: iso,
          status: iso < todayIst ? 'adjourned' : 'scheduled',
          sittingTime: '11:00 AM',
          sourceUrl: 'https://sansad.in/ls',
        });
        if (outcome === 'added') added++;
        else if (outcome === 'updated') updated++;
      }
    }
    logIngestion(db, { sourceUrl: lsApiUrl, rowsAdded: added, rowsUpdated: updated });
    report.push({ sourceUrl: lsApiUrl, status: 'ok', rowsAdded: added, rowsUpdated: updated });
  } catch (e) {
    const msg = e?.message || String(e);
    logIngestion(db, { sourceUrl: lsApiUrl, rowsAdded: 0, rowsUpdated: 0, errorMessage: msg });
    report.push({ sourceUrl: lsApiUrl, status: 'error', error: msg });
  }

  // 2. Official announcement HTML pages (MPA, LS, RS)
  const htmlSources = [
    { url: 'https://www.mpa.gov.in/whats-new', house: 'Lok Sabha' },
    { url: 'https://sansad.in/ls', house: 'Lok Sabha' },
    { url: 'https://sansad.in/rs', house: 'Rajya Sabha' },
  ];

  for (const s of htmlSources) {
    try {
      const res = await fetch(s.url, {
        headers: { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8' },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const parsed = extractCommencementNotices(html, s.url, s.house);
      let added = 0;
      let updated = 0;
      for (const row of parsed) {
        const outcome = upsertCalendarRow(db, todayIst, row);
        if (outcome === 'added') added++;
        else if (outcome === 'updated') updated++;
      }
      logIngestion(db, { sourceUrl: s.url, rowsAdded: added, rowsUpdated: updated });
      report.push({ sourceUrl: s.url, status: 'ok', rowsAdded: added, rowsUpdated: updated });
    } catch (e) {
      const msg = e?.message || String(e);
      logIngestion(db, { sourceUrl: s.url, rowsAdded: 0, rowsUpdated: 0, errorMessage: msg });
      report.push({ sourceUrl: s.url, status: 'error', error: msg });
    }
  }

  const totalRows = db.prepare(`SELECT COUNT(*) AS n FROM session_calendar`).get().n;
  const upcomingCount = db.prepare(`SELECT COUNT(*) AS n FROM session_calendar WHERE date >= ? AND status = 'scheduled'`).get(todayIst).n;
  return { ok: true, todayIst, totalRows, upcomingCount, sources: report };
}
