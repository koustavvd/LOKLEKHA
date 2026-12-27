import type {BillRecord} from '../data/billSchema';
import type {DailyBriefingReport} from '../data/briefingSchema';

export interface BackendCounts {
  sessions: number;
  sittingDates: number;
  lsProceedings: number;
  rsProceedings: number;
  questions: number;
  debates: number;
  bills: number;
  billsOfficial: number;
  billsPrs: number;
  committeeReports: number;
  enactedActs: number;
  briefings: number;
  sources: number;
  syncRuns: number;
  syncErrors: number;
}

export interface SyncSourceRow {
  source_key: string;
  name: string;
  institution: string;
  is_official: number;
  endpoint: string;
  status: string;
  last_success_at: string | null;
  last_failure_at: string | null;
  last_error: string | null;
  total_imported: number;
  total_updated: number;
  total_skipped: number;
  coverage_note: string | null;
}

export interface SyncRunRow {
  id: number;
  source_key: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  error_count: number;
  checkpoint: string | null;
}

export interface SyncErrorRow {
  id: number;
  run_id: number | null;
  source_key: string;
  target_url: string | null;
  error_message: string;
  created_at: string;
}

export interface OpsStatusResponse {
  syncing: string | null;
  counts: BackendCounts;
  sources: SyncSourceRow[];
  runs: SyncRunRow[];
  errors: SyncErrorRow[];
  pendingBriefings: Array<{
    date_iso: string;
    session_name: string;
    summary: string;
    publication_status: string;
    last_updated_at: string;
  }>;
  pendingBills: Array<{
    id: string;
    official_title: string;
    introducing_house: string;
    current_status: string;
    data_origin: string;
    last_updated_at: string;
  }>;
}

export async function fetchApiHealth(): Promise<{ok: boolean; counts?: BackendCounts}> {
  const res = await fetch('/api/health', {headers: {Accept: 'application/json'}});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export type BriefingDayState =
  | 'available_published'
  | 'available_draft'
  | 'not_collected'
  | 'no_sitting'
  | 'future_scheduled'
  | 'future_date';

export interface DateBriefingResponse {
  date: string;
  todayIst: string;
  dayState: BriefingDayState;
  stateMessage: string;
  isOfficialSitting: boolean;
  sessionLabel: string | null;
  sessionPeriod: string | null;
  recordCounts: {
    questions: number;
    debates: number;
    committeeReports: number;
    bills: number;
  };
  availableDates: string[];
  report: DailyBriefingReport | null;
}

export async function fetchBriefingForDate(
  date: string,
  signal?: AbortSignal,
): Promise<DateBriefingResponse> {
  const res = await fetch(
    `/api/parliament/briefing?date=${encodeURIComponent(date)}`,
    {
      headers: {Accept: 'application/json'},
      cache: 'no-store',
      signal,
    },
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchBriefingsMap(): Promise<Record<string, DailyBriefingReport>> {
  const res = await fetch('/api/briefings', {headers: {Accept: 'application/json'}});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {reports?: Record<string, DailyBriefingReport>};
  return data.reports ?? {};
}

export async function fetchBillsList(): Promise<BillRecord[]> {
  const res = await fetch('/api/bills?limit=200', {headers: {Accept: 'application/json'}});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {bills?: BillRecord[]};
  return data.bills ?? [];
}

export async function saveBriefingToApi(report: DailyBriefingReport): Promise<void> {
  await fetch(`/api/briefings/${encodeURIComponent(report.date)}`, {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(report),
  });
}

export async function saveBillToApi(bill: BillRecord): Promise<void> {
  await fetch(`/api/bills/${encodeURIComponent(bill.id)}`, {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(bill),
  });
}

export async function fetchOpsStatus(): Promise<OpsStatusResponse> {
  const res = await fetch('/api/ops/status', {headers: {Accept: 'application/json'}});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function triggerSync(sourceKey: string): Promise<{ok: boolean; started?: string; error?: string}> {
  const res = await fetch('/api/ops/sync', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({sourceKey}),
  });
  return res.json();
}

export async function reviewBriefingDecision(date: string, decision: 'approve' | 'reject'): Promise<void> {
  const res = await fetch(`/api/ops/review/briefing/${encodeURIComponent(date)}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({decision, reviewer: 'Data Operations Reviewer'}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export type AssistantIntent =
  | 'SESSION_CALENDAR'
  | 'HOUSE_COMPOSITION'
  | 'ELECTION_DATA'
  | 'DATE_BRIEFING'
  | 'BILL_LOOKUP'
  | 'QA_LOOKUP'
  | 'COMMITTEE_LOOKUP'
  | 'GENERAL_ARCHIVE';

export interface AssistantSourceLink {
  uri: string;
  title: string;
  kind?: 'official' | 'secondary' | 'web';
}

export interface AssistantResponse {
  status: 'ok' | 'not_found';
  source: 'loklekha_sqlite' | 'google_search' | 'ai_general' | 'none';
  googleGroundingConfigured?: boolean;
  note?: string | null;
  debugReason?: string | null;
  query: string;
  normalizedQuery?: string;
  intent: AssistantIntent;
  category: string;
  abstained: boolean;
  confidencePill: string;
  headline: string;
  answer: string;
  tokens: string[];
  explicitDate: string | null;
  totalMatches: number;
  directAnswer: string;
  sources: AssistantSourceLink[];
  officialLinks: Array<{label: string; url: string}>;
  followUps: string[];
  timeline: Array<{
    date: string;
    type: string;
    label: string;
    house: string;
    origin: string;
  }>;
  bills: Array<{
    id: string;
    officialTitle: string;
    house: string;
    introductionDate: string;
    year: number;
    ministry: string;
    status: string;
    latestDevelopment: string;
    plainSummary: string;
    dataOrigin: string;
    timeline: Array<{date: string; house: string; stageLabel: string; description: string}>;
    fullTextUrl: string;
    sourceUrl: string;
    prsUrl: string | null;
  }>;
  questions: Array<{
    id: string;
    house: string;
    date_iso: string;
    session_label: string;
    question_number: string;
    question_type: string;
    asked_by: string;
    ministry: string;
    subject: string;
    document_url: string;
    pdf_url: string | null;
  }>;
  debates: Array<{
    id: string;
    house: string;
    date_iso: string;
    session_label: string;
    debate_type: string;
    classification: string;
    title: string;
    participants: string[];
    document_url: string;
    pdf_url: string | null;
    is_uncorrected: number;
  }>;
  committees: Array<{
    id: string;
    house: string;
    committee_name: string;
    report_number: string;
    date_iso: string;
    title: string;
    ministry: string;
    document_url: string;
    pdf_url: string | null;
  }>;
  acts: Array<{
    id: string;
    title: string;
    act_number: string;
    act_year: number;
    ministry: string;
    jurisdiction: string;
    document_url: string;
  }>;
  briefings: Array<{
    date_iso: string;
    session_name: string;
    summary: string;
    publication_status: string;
  }>;
  sessions: Array<{
    id: string;
    house: string;
    session_label: string;
    period_text: string;
    sitting_count: number;
    source_url: string;
  }>;
  suggestedQueries: string[];
}

export async function askAssistant(
  query: string,
  category = 'all',
  signal?: AbortSignal,
): Promise<AssistantResponse> {
  const res = await fetch('/api/assistant/ask', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Accept: 'application/json'},
    body: JSON.stringify({query, category}),
    cache: 'no-store',
    signal,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function reviewBillDecision(id: string, decision: 'approve' | 'reject'): Promise<void> {
  const res = await fetch(`/api/ops/review/bill/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({decision}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
