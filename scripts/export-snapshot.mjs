import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, getExactCounts } from '../server/db.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');
const OUT_DIR = join(ROOT_DIR, 'api', '_data');
const OUT_FILE = join(OUT_DIR, 'snapshot.json');

const db = getDb();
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

const sessions = db
  .prepare(`SELECT id, house, lok_sabha_no, session_no, session_label, period_text, sitting_count, source_url, retrieved_at FROM sessions ORDER BY lok_sabha_no DESC, session_no DESC`)
  .all();

const sittingDates = db
  .prepare(`SELECT id, session_id, house, date_iso, status, source_url, retrieved_at FROM sitting_dates ORDER BY date_iso DESC`)
  .all();

const sessionCalendar = db
  .prepare(`SELECT id, house, session_name, date, status, sitting_time, source_url, updated_at FROM session_calendar ORDER BY date ASC`)
  .all();

const bills = db
  .prepare(`
    SELECT id, official_title, bill_number, category, is_government_bill,
           introducing_house, introduction_date, introduction_year,
           ministry, session_name, plain_summary, current_status,
           full_text_url, data_origin, verification_status, publication_status,
           last_updated_at, record_json
    FROM bills
    ORDER BY introduction_date DESC, official_title ASC
  `)
  .all()
  .map((row) => ({
    id: row.id,
    official_title: row.official_title,
    bill_number: row.bill_number,
    category: row.category,
    is_government_bill: row.is_government_bill,
    introducing_house: row.introducing_house,
    introduction_date: row.introduction_date,
    introduction_year: row.introduction_year,
    ministry: row.ministry,
    session_name: row.session_name,
    plain_summary: row.plain_summary,
    current_status: row.current_status,
    full_text_url: row.full_text_url,
    data_origin: row.data_origin,
    verification_status: row.verification_status,
    publication_status: row.publication_status,
    last_updated_at: row.last_updated_at,
    record: JSON.parse(row.record_json),
  }));

const questions = db
  .prepare(`
    SELECT id, house, date_iso, session_label, lok_sabha_no, question_number,
           question_type, asked_by, ministry, subject, document_url, pdf_url,
           verification_status, retrieved_at
    FROM questions
    ORDER BY date_iso DESC, CAST(question_number AS INTEGER) ASC
  `)
  .all();

const debates = db
  .prepare(`
    SELECT id, house, date_iso, session_label, lok_sabha_no, debate_type,
           classification, title, participants_json, summary, document_url,
           pdf_url, is_uncorrected, verification_status, retrieved_at
    FROM debates
    ORDER BY date_iso DESC, is_uncorrected DESC
  `)
  .all()
  .map((r) => ({
    id: r.id,
    house: r.house,
    date_iso: r.date_iso,
    session_label: r.session_label,
    lok_sabha_no: r.lok_sabha_no,
    debate_type: r.debate_type,
    classification: r.classification,
    title: r.title,
    participants: JSON.parse(r.participants_json || '[]'),
    summary: r.summary,
    document_url: r.document_url,
    pdf_url: r.pdf_url,
    is_uncorrected: r.is_uncorrected,
    verification_status: r.verification_status,
    retrieved_at: r.retrieved_at,
  }));

const committeeReports = db
  .prepare(`
    SELECT id, house, committee_name, report_number, date_iso, lok_sabha_no,
           title, ministry, document_url, pdf_url, language,
           verification_status, retrieved_at
    FROM committee_reports
    ORDER BY date_iso DESC
  `)
  .all();

const enactedActs = db
  .prepare(`
    SELECT id, handle, title, act_number, act_year, enact_date, ministry,
           department, jurisdiction, document_url, retrieved_at
    FROM enacted_acts
    ORDER BY act_year DESC
  `)
  .all();

const briefings = db
  .prepare(`
    SELECT date_iso, session_name, summary, publication_status,
           verification_status, last_updated_at, reviewed_by, published_at, report_json
    FROM briefings
    ORDER BY date_iso DESC
  `)
  .all()
  .map((r) => ({
    date_iso: r.date_iso,
    session_name: r.session_name,
    summary: r.summary,
    publication_status: r.publication_status,
    verification_status: r.verification_status,
    last_updated_at: r.last_updated_at,
    reviewed_by: r.reviewed_by,
    published_at: r.published_at,
    report: JSON.parse(r.report_json),
  }));

const documents = db
  .prepare(`
    SELECT id, source_key, title, institution, house, document_type,
           document_url, pdf_url, parliamentary_date, publication_date,
           retrieved_at, version, sha256, is_official, is_uncorrected,
           verification_status
    FROM sources
    ORDER BY parliamentary_date DESC
  `)
  .all();

const syncSources = db
  .prepare(`SELECT * FROM sync_sources ORDER BY is_official DESC, source_key ASC`)
  .all();

const syncRuns = db
  .prepare(`SELECT id, source_key, started_at, finished_at, status, imported_count, updated_count, skipped_count, error_count, checkpoint FROM sync_runs ORDER BY id DESC LIMIT 30`)
  .all();

const syncErrors = db
  .prepare(`SELECT id, run_id, source_key, target_url, error_message, created_at FROM sync_errors ORDER BY id DESC LIMIT 30`)
  .all();

const snapshot = {
  generatedAt: new Date().toISOString(),
  mode: 'readonly_snapshot',
  counts,
  coverage,
  sessions,
  sittingDates,
  sessionCalendar,
  bills,
  questions,
  debates,
  committeeReports,
  enactedActs,
  briefings,
  documents,
  syncSources,
  syncRuns,
  syncErrors,
};

mkdirSync(OUT_DIR, { recursive: true });
const json = JSON.stringify(snapshot);
writeFileSync(OUT_FILE, json, 'utf8');

const sizeMb = (Buffer.byteLength(json, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(`Exported snapshot to api/_data/snapshot.json (${sizeMb} MB)`);
console.log('Counts:', JSON.stringify(counts));
