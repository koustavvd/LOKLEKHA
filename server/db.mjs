import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = join(__dirname, '..');
export const DATA_DIR = join(ROOT_DIR, 'data');
export const DB_PATH = join(DATA_DIR, 'loklekha.db');

mkdirSync(DATA_DIR, { recursive: true });

let _db = null;

export function getDb() {
  if (_db) return _db;
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  _db = db;
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      house TEXT NOT NULL,
      lok_sabha_no INTEGER,
      session_no INTEGER,
      session_label TEXT NOT NULL,
      period_text TEXT,
      sitting_count INTEGER DEFAULT 0,
      source_url TEXT,
      retrieved_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sitting_dates (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      house TEXT NOT NULL,
      date_iso TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sitting',
      source_url TEXT,
      retrieved_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sitting_date ON sitting_dates(date_iso DESC);
    CREATE INDEX IF NOT EXISTS idx_sitting_house ON sitting_dates(house, date_iso DESC);

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      source_key TEXT NOT NULL,
      title TEXT NOT NULL,
      institution TEXT NOT NULL,
      house TEXT NOT NULL,
      document_type TEXT NOT NULL,
      document_url TEXT NOT NULL,
      pdf_url TEXT,
      parliamentary_date TEXT,
      publication_date TEXT,
      retrieved_at TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      sha256 TEXT NOT NULL,
      is_official INTEGER NOT NULL DEFAULT 1,
      is_uncorrected INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      raw_text TEXT,
      metadata_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sources_date ON sources(parliamentary_date DESC);
    CREATE INDEX IF NOT EXISTS idx_sources_type ON sources(document_type, house);
    CREATE INDEX IF NOT EXISTS idx_sources_key ON sources(source_key);

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      official_title TEXT NOT NULL,
      bill_number TEXT,
      category TEXT NOT NULL,
      is_government_bill INTEGER NOT NULL DEFAULT 1,
      introducing_house TEXT NOT NULL,
      introduction_date TEXT,
      introduction_year INTEGER,
      introducing_member TEXT,
      ministry TEXT,
      session_name TEXT,
      plain_summary TEXT,
      current_status TEXT NOT NULL,
      latest_development TEXT,
      full_text_url TEXT,
      act_number TEXT,
      assent_date TEXT,
      gazette_ref TEXT,
      gazette_url TEXT,
      data_origin TEXT NOT NULL DEFAULT 'official',
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      publication_status TEXT NOT NULL DEFAULT 'draft',
      record_json TEXT NOT NULL,
      last_updated_at TEXT NOT NULL,
      FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bills_year ON bills(introduction_year DESC, introduction_date DESC);
    CREATE INDEX IF NOT EXISTS idx_bills_status ON bills(current_status);
    CREATE INDEX IF NOT EXISTS idx_bills_house ON bills(introducing_house);
    CREATE INDEX IF NOT EXISTS idx_bills_ministry ON bills(ministry);

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      house TEXT NOT NULL,
      date_iso TEXT,
      session_label TEXT,
      lok_sabha_no TEXT,
      question_number TEXT,
      question_type TEXT NOT NULL,
      asked_by TEXT,
      ministry TEXT,
      subject TEXT,
      question_text TEXT,
      ministerial_answer TEXT,
      document_url TEXT,
      pdf_url TEXT,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      retrieved_at TEXT NOT NULL,
      FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_q_date ON questions(date_iso DESC);
    CREATE INDEX IF NOT EXISTS idx_q_ministry ON questions(ministry);
    CREATE INDEX IF NOT EXISTS idx_q_type ON questions(question_type, house);

    CREATE TABLE IF NOT EXISTS debates (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      house TEXT NOT NULL,
      date_iso TEXT,
      session_label TEXT,
      lok_sabha_no TEXT,
      debate_type TEXT,
      classification TEXT NOT NULL,
      title TEXT NOT NULL,
      participants_json TEXT,
      summary TEXT,
      document_url TEXT,
      pdf_url TEXT,
      is_uncorrected INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      retrieved_at TEXT NOT NULL,
      FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_deb_date ON debates(date_iso DESC);
    CREATE INDEX IF NOT EXISTS idx_deb_class ON debates(classification, house);

    CREATE TABLE IF NOT EXISTS committee_reports (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      house TEXT NOT NULL,
      committee_name TEXT,
      report_number TEXT,
      date_iso TEXT,
      lok_sabha_no TEXT,
      title TEXT NOT NULL,
      ministry TEXT,
      document_url TEXT,
      pdf_url TEXT,
      language TEXT,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      retrieved_at TEXT NOT NULL,
      FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_comm_date ON committee_reports(date_iso DESC);

    CREATE TABLE IF NOT EXISTS enacted_acts (
      id TEXT PRIMARY KEY,
      handle TEXT,
      title TEXT NOT NULL,
      act_number TEXT,
      act_year INTEGER,
      enact_date TEXT,
      ministry TEXT,
      department TEXT,
      jurisdiction TEXT,
      document_url TEXT,
      retrieved_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_acts_year ON enacted_acts(act_year DESC);

    CREATE TABLE IF NOT EXISTS briefings (
      date_iso TEXT PRIMARY KEY,
      session_name TEXT,
      summary TEXT,
      publication_status TEXT NOT NULL DEFAULT 'draft_generated',
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      last_updated_at TEXT NOT NULL,
      reviewed_by TEXT,
      published_at TEXT,
      report_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_sources (
      source_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      institution TEXT NOT NULL,
      is_official INTEGER NOT NULL DEFAULT 1,
      endpoint TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'idle',
      last_success_at TEXT,
      last_failure_at TEXT,
      last_error TEXT,
      total_imported INTEGER NOT NULL DEFAULT 0,
      total_updated INTEGER NOT NULL DEFAULT 0,
      total_skipped INTEGER NOT NULL DEFAULT 0,
      coverage_note TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_key TEXT NOT NULL,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      status TEXT NOT NULL,
      imported_count INTEGER NOT NULL DEFAULT 0,
      updated_count INTEGER NOT NULL DEFAULT 0,
      skipped_count INTEGER NOT NULL DEFAULT 0,
      error_count INTEGER NOT NULL DEFAULT 0,
      checkpoint TEXT,
      log_json TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER,
      source_key TEXT NOT NULL,
      target_url TEXT,
      error_message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      house TEXT NOT NULL CHECK (house IN ('Lok Sabha', 'Rajya Sabha')),
      session_name TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('scheduled', 'adjourned', 'non_sitting')),
      sitting_time TEXT,
      source_url TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(house, date)
    );
    CREATE INDEX IF NOT EXISTS idx_sc_date_status ON session_calendar(date ASC, status, house);

    CREATE TABLE IF NOT EXISTS ingestion_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      job_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      rows_added INTEGER NOT NULL DEFAULT 0,
      rows_updated INTEGER NOT NULL DEFAULT 0,
      error_message TEXT
    );
  `);

  // Seed active Winter Session 2026 (18th Lok Sabha · Session 9) idempotently from official Digital Sansad dates
  const seedCal = db.prepare(`
    INSERT INTO session_calendar (house, session_name, date, status, sitting_time, source_url, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(house, date) DO NOTHING
  `);
  const seedNow = new Date().toISOString();
  const winterSessionName = '18th Lok Sabha · Session 9, Winter Session 2026';
  const lsSeedRows = [
    ['Lok Sabha', winterSessionName, '2026-12-21', 'adjourned', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-22', 'adjourned', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-23', 'adjourned', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-24', 'adjourned', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-25', 'non_sitting', null, 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-26', 'non_sitting', null, 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-27', 'non_sitting', null, 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-28', 'scheduled', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-29', 'scheduled', '11:00 AM', 'https://sansad.in/ls', seedNow],
    ['Lok Sabha', winterSessionName, '2026-12-30', 'scheduled', '11:00 AM', 'https://sansad.in/ls', seedNow],
  ];
  for (const r of lsSeedRows) seedCal.run(...r);

  const seedSource = db.prepare(`
    INSERT INTO sync_sources (source_key, name, institution, is_official, endpoint, status, coverage_note)
    VALUES (?, ?, ?, ?, ?, 'idle', ?)
    ON CONFLICT(source_key) DO NOTHING
  `);

  const knownSources = [
    [
      'sansad_sessions',
      'Digital Sansad — Sessions & Sitting Dates',
      'Lok Sabha Secretariat',
      1,
      'https://sansad.in/api_ls/business/AllLoksabhaAndSessionDates',
      '13th–18th Lok Sabha official session periods & exact sitting dates + Union Ministries list.',
    ],
    [
      'elibrary_bills',
      'Parliament Digital Library — Bills Register',
      'Parliament of India (DSpace 7.4)',
      1,
      'https://elibrary.sansad.in/server/api (collection: Bills)',
      'Official LS & RS historical bill register (11,629 total; latest digitized years through 2013 in this collection).',
    ],
    [
      'prs_bills',
      'PRS Legislative Research — Bill Track',
      'PRS Legislative Research (Secondary)',
      0,
      'https://prsindia.org/billtrack',
      'Independent secondary research: live 2024–2026 Bills, statuses, ministries, LS/RS timelines & PDF links.',
    ],
    [
      'elibrary_questions',
      'Parliament Digital Library — Questions & Answers (Part 1)',
      'Parliament of India (DSpace 7.4)',
      1,
      'https://elibrary.sansad.in/server/api (collection: Part 1 Q&A)',
      'Official Lok Sabha Starred & Unstarred Q&A metadata with handle URLs and PDF bitstreams (1,160,018 total; 11,475 in 2026).',
    ],
    [
      'elibrary_debates',
      'Parliament Digital Library — Debates, Uncorrected Debates & Bulletins',
      'Parliament of India (DSpace 7.4)',
      1,
      'https://elibrary.sansad.in/server/api (Part 2 + Uncorrected + Bulletins)',
      'Official debates, Papers Laid, full-day uncorrected debate PDFs, and Lok Sabha Bulletins I & II.',
    ],
    [
      'elibrary_committees',
      'Parliament Digital Library — Committee Reports',
      'Parliament of India (DSpace 7.4)',
      1,
      'https://elibrary.sansad.in/server/api (collection: Parliamentary Committee Reports)',
      'Standing & Joint Parliamentary Committee reports (13,447 total; 315 in 2026).',
    ],
    [
      'indiacode_acts',
      'India Code — Enacted Acts',
      'Ministry of Law and Justice (DSpace 9.1)',
      1,
      'https://indiacode.gov.in/server/api',
      'Official repository of enacted Central & State Acts (133,375 items) for verifying passed Bills.',
    ],
    [
      'rajya_sabha_portal',
      'Rajya Sabha — Digital Sansad Portal',
      'Rajya Sabha Secretariat',
      1,
      'https://sansad.in/rs',
      'HTTP 200 via curl; Node undici rejects malformed Content-Length header. RS bills/reports indexed via eLibrary & PRS.',
    ],
    [
      'briefing_builder',
      'Daily Parliament Briefing Generator',
      'LokLekha Deterministic Aggregator',
      1,
      'local://data/loklekha.db',
      'Builds source-linked draft briefings strictly from verified sitting dates with imported official records.',
    ],
  ];

  for (const row of knownSources) seedSource.run(...row);
}

export function getExactCounts(db = getDb()) {
  const c = (sql) => db.prepare(sql).get().n;
  return {
    sessions: c('SELECT COUNT(*) AS n FROM sessions'),
    sittingDates: c('SELECT COUNT(*) AS n FROM sitting_dates'),
    lsProceedings: c("SELECT COUNT(*) AS n FROM debates WHERE house = 'Lok Sabha'"),
    rsProceedings: c("SELECT COUNT(*) AS n FROM debates WHERE house = 'Rajya Sabha'"),
    questions: c('SELECT COUNT(*) AS n FROM questions'),
    debates: c('SELECT COUNT(*) AS n FROM debates'),
    bills: c('SELECT COUNT(*) AS n FROM bills'),
    billsOfficial: c("SELECT COUNT(*) AS n FROM bills WHERE data_origin = 'official'"),
    billsPrs: c("SELECT COUNT(*) AS n FROM bills WHERE data_origin = 'secondary_prs'"),
    committeeReports: c('SELECT COUNT(*) AS n FROM committee_reports'),
    enactedActs: c('SELECT COUNT(*) AS n FROM enacted_acts'),
    briefings: c('SELECT COUNT(*) AS n FROM briefings'),
    sources: c('SELECT COUNT(*) AS n FROM sources'),
    syncRuns: c('SELECT COUNT(*) AS n FROM sync_runs'),
    syncErrors: c('SELECT COUNT(*) AS n FROM sync_errors'),
  };
}
