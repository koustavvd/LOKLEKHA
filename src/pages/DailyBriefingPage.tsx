import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  type DailyBriefingReport,
  type HouseFilter,
  OFFICIAL_PARLIAMENT_PORTALS,
  REPORT_STATUS_META,
  SECONDARY_SOURCES,
  type SourceDocument,
  createEmptyReport,
} from '../data/briefingSchema';
import {
  type BriefingDayState,
  type DateBriefingResponse,
  fetchBriefingForDate,
} from '../lib/apiClient';
import {Link} from '../lib/router';
import {
  ReportStatusBadge,
  VerificationBadge,
} from '../components/briefing/StatusBadge';
import {Breadcrumbs} from '../components/platform/Breadcrumbs';
import {EvidenceTag} from '../components/platform/EvidenceTag';

/** Current calendar date strictly in Asia/Kolkata (IST) as YYYY-MM-DD */
function getTodayIst(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Format a date-only YYYY-MM-DD safely without UTC/local timezone shifts */
function formatReadableDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(`${iso}T12:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

type HouseCardBadge =
  | 'SCHEDULED SITTING'
  | 'AWAITING RECORD'
  | 'NO SITTING SCHEDULED'
  | 'PUBLISHED'
  | 'PARTIAL RECORD';

interface HouseCardView {
  badge: HouseCardBadge;
  badgeTone: string;
  bodyCopy: string;
  sourcesDisplay: string;
  sourcesSubtext?: string;
  sessionNote: string;
}

/**
 * Single unified status helper for BOTH Lok Sabha and Rajya Sabha cards
 * (and the header Sitting Status strip). Strictly separates schedule status
 * from ingestion status so upcoming scheduled sittings never contradict
 * themselves as "unverified" or "not yet published".
 */
function resolveHouseCardState({
  houseName,
  selectedDate,
  todayIst,
  dayState,
  isOfficialSitting,
  sessionLabel,
  houseReport,
  isPubliclyVerified,
}: {
  houseName: 'Lok Sabha' | 'Rajya Sabha';
  selectedDate: string;
  todayIst: string;
  dayState: BriefingDayState | null;
  isOfficialSitting: boolean;
  sessionLabel: string | null;
  houseReport: DailyBriefingReport['houses']['Lok Sabha'];
  isPubliclyVerified: boolean;
}): HouseCardView {
  const docsCount = houseReport.documentsPublished ?? 0;

  // 1. Records available in DB for this House on selectedDate
  if (docsCount > 0) {
    return {
      badge: isPubliclyVerified ? 'PUBLISHED' : 'PARTIAL RECORD',
      badgeTone: isPubliclyVerified
        ? 'border-[#22543D]/35 bg-[#22543D]/10 text-[#1D4733]'
        : 'border-[#B85D16]/35 bg-[#B85D16]/8 text-[#8C450E]',
      bodyCopy:
        houseReport.businessSummary ||
        `${docsCount} official ${houseName} document(s) attached for this date.`,
      sourcesDisplay: String(docsCount),
      sessionNote: sessionLabel || houseReport.sessionNote || 'Recorded sitting',
    };
  }

  // 2. Upcoming scheduled sitting (selectedDate > todayIst inside a known session window)
  if (selectedDate > todayIst && (dayState === 'future_scheduled' || isOfficialSitting)) {
    const label =
      houseName === 'Lok Sabha'
        ? sessionLabel || 'Active Session'
        : sessionLabel
          ? `Concurrent session window (${sessionLabel})`
          : 'Active Session';
    return {
      badge: 'SCHEDULED SITTING',
      badgeTone: 'border-[#1A365D]/35 bg-[#1A365D]/8 text-[#1A365D]',
      bodyCopy: `Scheduled sitting for ${houseName} (${label}). Official proceedings and bulletins will appear here once published.`,
      sourcesDisplay: '—',
      sourcesSubtext: 'Pending',
      sessionNote: label,
    };
  }

  // 3. Verified non-sitting day (weekend / recess / inter-session)
  if (dayState === 'no_sitting' || dayState === 'future_date' || !isOfficialSitting) {
    return {
      badge: 'NO SITTING SCHEDULED',
      badgeTone: 'border-[#8F641B]/30 bg-[#C99A45]/10 text-[#6D4B13]',
      bodyCopy: `No ${houseName} sitting was scheduled for this date.`,
      sourcesDisplay: '—',
      sessionNote: 'Inter-session / Non-sitting day',
    };
  }

  // 4. Sitting date (past or today), no DB records ingested yet for this House
  return {
    badge: 'AWAITING RECORD',
    badgeTone: 'border-[#B85D16]/30 bg-[#B85D16]/8 text-[#8C450E]',
    bodyCopy: `No official ${houseName} bulletin or record has been ingested for this date yet.`,
    sourcesDisplay: '0 (pending sync)',
    sessionNote: 'Not yet ingested',
  };
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Not yet published';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SourceLinks({
  sourceIds,
  sources,
}: {
  sourceIds: string[];
  sources: SourceDocument[];
}) {
  const matched = sourceIds
    .map((id) => sources.find((s) => s.id === id))
    .filter((s): s is SourceDocument => Boolean(s));

  if (matched.length === 0) {
    return (
      <span className="font-mono text-[0.66rem] text-[#8C450E]">
        Source citation pending verification
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {matched.map((src) => (
        <a
          key={src.id}
          href={src.documentUrl || '#'}
          target={src.documentUrl ? '_blank' : undefined}
          rel={src.documentUrl ? 'noreferrer' : undefined}
          className="inline-flex items-center gap-1.5 font-mono text-[0.66rem] text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
        >
          <span>{src.title}</span>
          <span className="text-[#6F6254]">({src.documentType})</span>
          {src.isUncorrectedRecord && (
            <span className="rounded-sm border border-[#8F641B]/30 px-1 text-[0.58rem] text-[#6D4B13]">
              Uncorrected
            </span>
          )}
        </a>
      ))}
    </div>
  );
}

export function DailyBriefingPage() {
  const todayIst = useMemo(() => getTodayIst(), []);
  const [selectedDate, setSelectedDateState] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('date');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
    return getTodayIst();
  });
  const [datePayload, setDatePayload] = useState<DateBriefingResponse | null>(null);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [houseFilter, setHouseFilter] = useState<HouseFilter>('All');
  const [ministryFilter, setMinistryFilter] = useState<string>('All');
  const [qTypeFilter, setQTypeFilter] = useState<'All' | 'Starred' | 'Unstarred'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const reqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  /** Single controlled date-selection entry point */
  const selectDate = useCallback((nextDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setSelectedDateState(nextDate);
    setMinistryFilter('All');
    setQTypeFilter('All');
    setSearchQuery('');
    // Keep URL ?date= synchronized cleanly without reloading the page
    const url = new URL(window.location.href);
    url.searchParams.set('date', nextDate);
    window.history.replaceState({}, '', url.toString());
    // Clear previous date's report immediately if selecting a different date
    setDatePayload((prev) => (prev && prev.date === nextDate ? prev : null));
    setFetchError(null);
    setRefreshToken((n) => n + 1);
  }, []);

  /** Explicit per-date backend fetch with request cancellation & stale-response guard */
  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++reqIdRef.current;

    setLoading(true);
    setFetchError(null);
    // Never leave another date's report displayed while loading the new date
    setDatePayload((prev) => (prev && prev.date === selectedDate ? prev : null));

    fetchBriefingForDate(selectedDate, controller.signal)
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setDatePayload(res);
        setAvailableDates(res.availableDates ?? []);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || reqId !== reqIdRef.current) return;
        setDatePayload(null);
        setFetchError(
          err instanceof Error ? err.message : 'Unable to reach LokLekha backend API.',
        );
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [selectedDate, refreshToken]);

  // Re-fetch current date when reviewer updates/publishes briefings
  useEffect(() => {
    const refresh = () => setRefreshToken((n) => n + 1);
    window.addEventListener('loklekha:briefings-updated', refresh);
    return () => window.removeEventListener('loklekha:briefings-updated', refresh);
  }, []);

  // Strict binding: never reuse another date's report object!
  const report: DailyBriefingReport = useMemo(() => {
    if (datePayload && datePayload.date === selectedDate && datePayload.report) {
      return datePayload.report;
    }
    const empty = createEmptyReport(selectedDate);
    if (datePayload && datePayload.date === selectedDate) {
      if (datePayload.sessionLabel) {
        empty.sessionName = datePayload.sessionLabel;
        empty.houses['Lok Sabha'].sessionNote = datePayload.sessionLabel;
      }
      if (datePayload.dayState === 'no_sitting') {
        empty.houses['Lok Sabha'].sittingStatus = 'non_sitting';
        empty.houses['Lok Sabha'].statusNote = 'No Lok Sabha sitting recorded on this date.';
        empty.houses['Rajya Sabha'].sittingStatus = 'unknown';
        empty.houses['Rajya Sabha'].statusNote = 'Rajya Sabha daily sitting status not yet connected.';
      } else if (datePayload.dayState === 'not_collected' && datePayload.isOfficialSitting) {
        empty.houses['Lok Sabha'].sittingStatus = 'sitting';
        empty.houses['Lok Sabha'].statusNote = 'Official sitting day — records have not yet been collected by LokLekha.';
        empty.houses['Rajya Sabha'].statusNote = 'Records have not yet been collected by LokLekha.';
      } else if (datePayload.dayState === 'future_scheduled') {
        empty.houses['Lok Sabha'].sittingStatus = 'unknown';
        empty.houses['Lok Sabha'].statusNote = `Scheduled sitting date (${datePayload.sessionLabel ?? ''}) — has not occurred yet.`;
      }
    }
    return empty;
  }, [datePayload, selectedDate]);

  const activeDayState =
    datePayload && datePayload.date === selectedDate ? datePayload.dayState : null;
  const activeStateMessage =
    datePayload && datePayload.date === selectedDate ? datePayload.stateMessage : '';

  // Previous / Next available sitting date navigation (strictly from real archive dates)
  const dateIdx = availableDates.indexOf(selectedDate);
  const prevAvailable =
    dateIdx === -1
      ? availableDates.find((d) => d < selectedDate) ?? null
      : availableDates[dateIdx + 1] ?? null;
  const nextAvailable =
    dateIdx === -1
      ? [...availableDates].reverse().find((d) => d > selectedDate) ?? null
      : dateIdx > 0
        ? availableDates[dateIdx - 1]
        : null;
  const latestAvailable = availableDates[0] ?? null;

  const q = searchQuery.trim().toLowerCase();
  const matchesHouse = (h: 'Lok Sabha' | 'Rajya Sabha') =>
    houseFilter === 'All' || houseFilter === h;
  const matchesSearch = (...fields: (string | string[] | undefined)[]) => {
    if (!q) return true;
    return fields.some((f) => {
      if (!f) return false;
      if (Array.isArray(f)) return f.some((item) => item.toLowerCase().includes(q));
      return f.toLowerCase().includes(q);
    });
  };

  const ministries = useMemo(() => {
    const set = new Set<string>();
    report.questions.forEach((item) => {
      if (item.ministry.trim()) set.add(item.ministry.trim());
    });
    return Array.from(set).sort();
  }, [report.questions]);

  const filteredDevelopments = report.keyDevelopments.filter(
    (d) =>
      matchesHouse(d.house) &&
      matchesSearch(d.headline, d.whatHappened, d.whyItMatters, d.participants),
  );
  const filteredDiscussions = report.discussions.filter(
    (d) =>
      matchesHouse(d.house) &&
      matchesSearch(
        d.topic,
        d.whatWasDiscussed,
        d.documentedPositions,
        d.governmentResponse,
        d.participants,
      ),
  );
  const filteredQuestions = report.questions.filter(
    (item) =>
      matchesHouse(item.house) &&
      (ministryFilter === 'All' || item.ministry === ministryFilter) &&
      (qTypeFilter === 'All' || item.questionType === qTypeFilter) &&
      matchesSearch(
        item.questionNumber,
        item.askedBy,
        item.ministry,
        item.questionText,
        item.ministerialAnswer,
      ),
  );
  const filteredBills = report.bills.filter(
    (b) =>
      matchesHouse(b.house) &&
      matchesSearch(b.billName, b.stage, b.dateActivity, b.ministryOrMember),
  );
  const filteredImplications = report.citizenImplications.filter((imp) =>
    matchesSearch(imp.title, imp.underlyingFact, imp.potentialImpact),
  );
  const filteredUpcoming = report.upcomingBusiness.filter(
    (u) => matchesHouse(u.house) && matchesSearch(u.title, u.category),
  );

  const hasAnyContent =
    report.keyDevelopments.length > 0 ||
    report.discussions.length > 0 ||
    report.questions.length > 0 ||
    report.bills.length > 0 ||
    report.citizenImplications.length > 0 ||
    report.upcomingBusiness.length > 0 ||
    report.sources.length > 0;

  const isPubliclyVerified =
    report.publicationStatus === 'published' ||
    report.publicationStatus === 'updated_with_documents';

  const activeIsOfficialSitting =
    datePayload && datePayload.date === selectedDate ? datePayload.isOfficialSitting : false;
  const activeSessionLabel =
    datePayload && datePayload.date === selectedDate ? datePayload.sessionLabel : null;

  const houseCards = useMemo(() => {
    return {
      'Lok Sabha': resolveHouseCardState({
        houseName: 'Lok Sabha',
        selectedDate,
        todayIst,
        dayState: activeDayState,
        isOfficialSitting: activeIsOfficialSitting,
        sessionLabel: activeSessionLabel,
        houseReport: report.houses['Lok Sabha'],
        isPubliclyVerified,
      }),
      'Rajya Sabha': resolveHouseCardState({
        houseName: 'Rajya Sabha',
        selectedDate,
        todayIst,
        dayState: activeDayState,
        isOfficialSitting: activeIsOfficialSitting,
        sessionLabel: activeSessionLabel,
        houseReport: report.houses['Rajya Sabha'],
        isPubliclyVerified,
      }),
    };
  }, [
    selectedDate,
    todayIst,
    activeDayState,
    activeIsOfficialSitting,
    activeSessionLabel,
    report.houses,
    isPubliclyVerified,
  ]);

  return (
    <div className="space-y-12 md:space-y-14">
      {/* A. Page Header */}
      <header className="border-b border-[#DDD2BF] pb-8">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Daily Parliament Briefing'},
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[0.7rem] font-medium tracking-[0.16em] text-[#B85D16] uppercase">
            Daily Parliament Briefing
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <ReportStatusBadge status={report.publicationStatus} />
            <Link
              to="/today/parliament/admin"
              className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2.5 py-0.5 font-mono text-[0.64rem] font-medium tracking-[0.08em] text-[#1A365D] uppercase transition-colors hover:border-[#1A365D]/40"
            >
              Review Console →
            </Link>
          </div>
        </div>

        <h1 className="mt-3 font-serif text-[clamp(2.4rem,4.8vw,3.6rem)] font-medium leading-[1.06] tracking-[-0.015em] text-[#1D1814]">
          Your Parliament. Explained.
        </h1>
        <p className="mt-3 max-w-[64ch] text-[1.02rem] leading-[1.68] text-[#594E43]">
          Understand what India’s Parliament discussed, questioned and decided.
        </p>

        {/* Status metadata strip */}
        <dl className="mt-6 grid gap-4 border-t border-[#EAE1D2] pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
              Selected Date
            </dt>
            <dd className="mt-1 text-[0.92rem] font-medium text-[#1D1814]">
              {formatReadableDate(selectedDate)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
              Parliamentary Session
            </dt>
            <dd className="mt-1 text-[0.92rem] text-[#1D1814]">
              {report.sessionName || 'Not verified for this date'}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
              Sitting Status
            </dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {loading ? (
                <span className="inline-flex items-center rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[#6F6254]">
                  Checking status…
                </span>
              ) : houseCards['Lok Sabha'].badge === houseCards['Rajya Sabha'].badge ? (
                <span
                  className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-medium tracking-[0.08em] uppercase ${houseCards['Lok Sabha'].badgeTone}`}
                >
                  {houseCards['Lok Sabha'].badge}
                </span>
              ) : (
                <>
                  <span
                    className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-medium tracking-[0.08em] uppercase ${houseCards['Lok Sabha'].badgeTone}`}
                  >
                    LS: {houseCards['Lok Sabha'].badge}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-medium tracking-[0.08em] uppercase ${houseCards['Rajya Sabha'].badgeTone}`}
                  >
                    RS: {houseCards['Rajya Sabha'].badge}
                  </span>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
              Last Updated
            </dt>
            <dd className="mt-1 font-mono text-[0.78rem] text-[#594E43]">
              {hasAnyContent ? formatTimestamp(report.lastUpdatedAt) : 'No record retrieved'}
            </dd>
          </div>
        </dl>

        {/* Honest non-published warning banner */}
        {hasAnyContent && !isPubliclyVerified && (
          <div
            role="status"
            className="mt-5 rounded-sm border border-[#B85D16]/35 bg-[#B85D16]/8 px-4 py-3 text-[0.86rem] leading-[1.55] text-[#6E360A]"
          >
            <strong>Draft / Unverified Record:</strong> This briefing has status{' '}
            <em>{REPORT_STATUS_META[report.publicationStatus].label}</em>. Content should not be
            cited as a verified final parliamentary record until approved in the Review Console.
          </div>
        )}
      </header>

      {/* Date navigation, House filter & search bar */}
      <section
        aria-label="Date navigation and filters"
        className="flex flex-col gap-4 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!prevAvailable}
            onClick={() => prevAvailable && selectDate(prevAvailable)}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.68rem] font-medium text-[#1D1814] transition-colors hover:border-[#1A365D]/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Prev Available
          </button>

          <label className="sr-only" htmlFor="briefing-date-picker">
            Select parliamentary date
          </label>
          <input
            id="briefing-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && selectDate(e.target.value)}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.78rem] text-[#1D1814] focus:border-[#1A365D] focus:outline-none"
          />

          <button
            type="button"
            disabled={!nextAvailable}
            onClick={() => nextAvailable && selectDate(nextAvailable)}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.68rem] font-medium text-[#1D1814] transition-colors hover:border-[#1A365D]/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next Available →
          </button>

          <button
            type="button"
            disabled={selectedDate === todayIst}
            onClick={() => selectDate(todayIst)}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-1.5 font-mono text-[0.62rem] font-medium uppercase tracking-[0.06em] text-[#594E43] transition-colors hover:border-[#1A365D]/40 hover:text-[#1A365D] disabled:opacity-45"
          >
            Today (IST)
          </button>

          {latestAvailable && (
            <button
              type="button"
              disabled={selectedDate === latestAvailable}
              title="Jump to the latest ingested archive date"
              onClick={() => selectDate(latestAvailable)}
              className="rounded-sm border border-[#1A365D]/30 bg-[#1A365D]/6 px-2.5 py-1.5 font-mono text-[0.62rem] font-medium uppercase tracking-[0.06em] text-[#1A365D] transition-colors hover:bg-[#1A365D]/12 disabled:opacity-45"
            >
              Latest Record ({latestAvailable})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Filter by House" className="flex rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-0.5">
            {(['All', 'Lok Sabha', 'Rajya Sabha'] as HouseFilter[]).map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={houseFilter === h}
                onClick={() => setHouseFilter(h)}
                className={`rounded-sm px-3 py-1 font-mono text-[0.66rem] font-medium uppercase tracking-[0.06em] transition-colors ${
                  houseFilter === h
                    ? 'bg-[#1A365D] text-[#FBF8F3]'
                    : 'text-[#594E43] hover:text-[#1D1814]'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <label className="sr-only" htmlFor="briefing-search">
            Search briefing content
          </label>
          <input
            id="briefing-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topics, MPs, bills, Q&A…"
            className="w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 text-[0.84rem] text-[#1D1814] placeholder:text-[#6F6254] focus:border-[#1A365D] focus:outline-none sm:w-64"
          />
        </div>
      </section>

      {/* Optional Executive Summary */}
      {report.summary && (
        <section aria-label="Daily summary" className="border-l-2 border-[#C99A45] pl-5">
          <p className="font-mono text-[0.65rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
            Verified Briefing Summary
          </p>
          <p className="mt-2 max-w-[70ch] text-[1.02rem] leading-[1.7] text-[#1D1814]">
            {report.summary}
          </p>
        </section>
      )}

      {/* B. Distinct Lok Sabha & Rajya Sabha Overview Panels */}
      <section aria-labelledby="houses-heading">
        <div className="mb-5">
          <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
            House-by-House Status
          </p>
          <h2 id="houses-heading" className="mt-1.5 font-serif text-[1.85rem] font-medium text-[#1D1814]">
            Parliament Overview
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {(['Lok Sabha', 'Rajya Sabha'] as const).map((houseName) => {
            if (houseFilter !== 'All' && houseFilter !== houseName) return null;
            const card = houseCards[houseName];
            const accent = houseName === 'Lok Sabha' ? '#22543D' : '#8B2635';
            const portals = OFFICIAL_PARLIAMENT_PORTALS.filter((p) => p.house === houseName);

            return (
              <article
                key={houseName}
                className="flex flex-col rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6"
                style={{borderTopWidth: '3px', borderTopColor: accent}}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono text-[0.82rem] font-semibold tracking-[0.16em] text-[#1D1814] uppercase">
                    {houseName}
                  </h3>
                  {loading ? (
                    <span className="inline-flex items-center rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[#6F6254]">
                      Checking…
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-medium tracking-[0.08em] uppercase ${card.badgeTone}`}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-[0.92rem] leading-[1.62] text-[#594E43]">
                  {loading
                    ? `Checking ${houseName} status and records for ${selectedDate}…`
                    : card.bodyCopy}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#EAE1D2] pt-4 text-[0.84rem]">
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.1em] text-[#6F6254] uppercase">
                      Published Sources
                    </dt>
                    <dd
                      title={card.sourcesSubtext}
                      className="mt-1 font-mono text-[0.9rem] text-[#1D1814] tabular-nums"
                    >
                      {loading ? '—' : card.sourcesDisplay}
                      {!loading && card.sourcesSubtext && (
                        <span className="ml-1.5 font-mono text-[0.68rem] text-[#6F6254]">
                          ({card.sourcesSubtext})
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.1em] text-[#6F6254] uppercase">
                      Session Note
                    </dt>
                    <dd className="mt-1 text-[#1D1814]">
                      {loading ? '—' : card.sessionNote}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-[#EAE1D2] pt-4">
                  <p className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                    Official {houseName} Portals
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[0.84rem]">
                    {portals.map((p) => (
                      <li key={p.url}>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
                        >
                          {p.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Loading / Request Error / Honest Empty-Day States */}
      {loading && (
        <section
          aria-live="polite"
          className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/60 px-6 py-8 font-mono text-[0.74rem] uppercase tracking-[0.12em] text-[#594E43]"
        >
          Loading parliamentary briefing for {selectedDate}…
        </section>
      )}

      {!loading && fetchError && (
        <section
          role="alert"
          className="rounded-sm border border-[#8B2635]/35 bg-[#8B2635]/8 p-6 sm:p-8"
        >
          <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#7A1E2C] uppercase">
            Source Unavailable · {selectedDate}
          </p>
          <h2 className="mt-2 font-serif text-[1.55rem] font-medium text-[#1D1814]">
            Could not load briefing data for {formatReadableDate(selectedDate)}.
          </h2>
          <p className="mt-2 text-[0.9rem] text-[#594E43]">
            Request failed ({fetchError}). A failed request is not treated as an empty parliamentary
            day.
          </p>
          <button
            type="button"
            onClick={() => setRefreshToken((n) => n + 1)}
            className="mt-4 rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[#FBF8F3] hover:bg-[#152B4A]"
          >
            Retry Request
          </button>
        </section>
      )}

      {!loading && !fetchError && !hasAnyContent && (
        <section
          aria-label="No briefing records available"
          className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/70 p-6 sm:p-8"
        >
          <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
            {activeDayState === 'no_sitting'
              ? `No Sitting Recorded · ${selectedDate}`
              : activeDayState === 'future_scheduled' || activeDayState === 'future_date'
                ? `Future Date · ${selectedDate}`
                : `Not Yet Collected · ${selectedDate}`}
          </p>
          <h2 className="mt-3 font-serif text-[1.7rem] font-medium text-[#1D1814]">
            {activeDayState === 'no_sitting'
              ? 'No parliamentary sitting recorded for this date.'
              : activeDayState === 'future_scheduled' || activeDayState === 'future_date'
                ? 'Proceedings for this date have not occurred yet.'
                : 'Records for this date have not yet been collected by LokLekha.'}
          </h2>
          <p className="mt-3 max-w-[68ch] text-[0.94rem] leading-[1.68] text-[#594E43]">
            {activeStateMessage ||
              `No briefing records are currently stored for ${formatReadableDate(selectedDate)}. LokLekha never displays another day’s report as a fallback.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              to="/ops"
              className="inline-flex items-center gap-2 rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#FBF8F3] uppercase hover:bg-[#152B4A]"
            >
              <span>Open Data Operations Console</span>
              <span aria-hidden="true">→</span>
            </Link>
            <a
              href="https://sansad.in/ls/business"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-4 py-2 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase hover:border-[#1A365D]/40"
            >
              Check Official Business Portal ↗
            </a>
          </div>
          {availableDates.length > 0 && (
            <div className="mt-6 border-t border-[#DDD2BF] pt-4">
              <p className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
                Available Sitting Dates With Imported Briefings ({availableDates.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {availableDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => selectDate(d)}
                    className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-1 font-mono text-[0.72rem] text-[#1A365D] hover:border-[#1A365D]/50"
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* C. Today's Key Developments */}
      <section aria-labelledby="dev-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Official Record Summary
        </p>
        <h2 id="dev-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Today’s Key Developments
        </h2>

        {filteredDevelopments.length === 0 ? (
          <p className="mt-4 text-[0.92rem] text-[#6F6254]">
            No verified key developments match the current date and filters.
          </p>
        ) : (
          <div className="mt-6 divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
            {filteredDevelopments.map((item) => (
              <article key={item.id} className="py-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.64rem] font-semibold tracking-[0.1em] text-[#1A365D] uppercase">
                    {item.house}
                  </span>
                  <span className="text-[#BFB097]">·</span>
                  <span className="font-mono text-[0.64rem] text-[#6F6254]">{item.date}</span>
                  <VerificationBadge status={item.verificationStatus} />
                  {item.aiAssisted && <EvidenceTag type="AI-Assisted" />}
                </div>
                <h3 className="mt-2 font-serif text-[1.55rem] font-medium leading-[1.2] text-[#1D1814]">
                  {item.headline}
                </h3>
                <div className="mt-3 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
                  <div>
                    <p className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      What Happened (Record)
                    </p>
                    <p className="mt-1.5 text-[0.94rem] leading-[1.66] text-[#1D1814]">
                      {item.whatHappened}
                    </p>
                    {item.participants.length > 0 && (
                      <p className="mt-2.5 text-[0.84rem] text-[#594E43]">
                        <span className="font-medium text-[#1D1814]">Documented participants:</span>{' '}
                        {item.participants.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="border-l border-[#EAE1D2] pl-5">
                    <p className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      Why This Matters (Interpretation)
                    </p>
                    <p className="mt-1.5 text-[0.9rem] leading-[1.62] text-[#594E43]">
                      {item.whyItMatters || 'No reviewer-verified interpretation added yet.'}
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <SourceLinks sourceIds={item.sourceIds} sources={report.sources} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* D. Important Discussions */}
      <section aria-labelledby="disc-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Debates & Deliberation
        </p>
        <h2 id="disc-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Important Discussions
        </h2>

        {filteredDiscussions.length === 0 ? (
          <p className="mt-4 text-[0.92rem] text-[#6F6254]">
            No verified debate summaries are available for the current date and filters.
          </p>
        ) : (
          <div className="mt-6 space-y-6">
            {filteredDiscussions.map((disc) => (
              <article
                key={disc.id}
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.64rem] font-semibold tracking-[0.1em] text-[#1A365D] uppercase">
                    {disc.house}
                  </span>
                  <VerificationBadge status={disc.verificationStatus} />
                  {disc.aiAssisted && <EvidenceTag type="AI-Assisted" />}
                </div>
                <h3 className="mt-2 font-serif text-[1.5rem] font-medium text-[#1D1814]">
                  {disc.topic}
                </h3>
                <dl className="mt-4 grid gap-4 text-[0.91rem] leading-[1.62] md:grid-cols-2">
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      What Was Discussed
                    </dt>
                    <dd className="mt-1 text-[#1D1814]">{disc.whatWasDiscussed}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      Documented Positions
                    </dt>
                    <dd className="mt-1 text-[#594E43]">
                      {disc.documentedPositions || 'Not specified in source record.'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      Government Response
                    </dt>
                    <dd className="mt-1 text-[#594E43]">
                      {disc.governmentResponse || 'No ministerial response recorded in attached source.'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.6rem] tracking-[0.12em] text-[#6F6254] uppercase">
                      What Remains Unresolved
                    </dt>
                    <dd className="mt-1 text-[#594E43]">
                      {disc.unresolved || 'Not stated in attached record.'}
                    </dd>
                  </div>
                </dl>
                {disc.participants.length > 0 && (
                  <p className="mt-4 text-[0.84rem] text-[#594E43]">
                    <span className="font-medium text-[#1D1814]">Verified speakers:</span>{' '}
                    {disc.participants.join(', ')}
                  </p>
                )}
                <div className="mt-4 border-t border-[#EAE1D2] pt-3">
                  <SourceLinks sourceIds={disc.sourceIds} sources={report.sources} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* E. Questions & Answers */}
      <section aria-labelledby="qa-heading" className="border-t border-[#DDD2BF] pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Parliamentary Oversight
            </p>
            <h2 id="qa-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
              Questions & Answers
            </h2>
          </div>

          {report.questions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter questions by ministry"
                value={ministryFilter}
                onChange={(e) => setMinistryFilter(e.target.value)}
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-1.5 text-[0.8rem] text-[#1D1814]"
              >
                <option value="All">All Ministries</option>
                {ministries.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter questions by type"
                value={qTypeFilter}
                onChange={(e) => setQTypeFilter(e.target.value as 'All' | 'Starred' | 'Unstarred')}
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-1.5 text-[0.8rem] text-[#1D1814]"
              >
                <option value="All">Starred & Unstarred</option>
                <option value="Starred">Starred</option>
                <option value="Unstarred">Unstarred</option>
              </select>
            </div>
          )}
        </div>

        {filteredQuestions.length === 0 ? (
          <p className="mt-4 text-[0.92rem] text-[#6F6254]">
            No parliamentary questions match the current date and filters.
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
            <table className="w-full min-w-[700px] border-collapse text-left text-[0.88rem]">
              <thead>
                <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.62rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
                  <th className="px-4 py-3">No. / Type</th>
                  <th className="px-4 py-3">House / MP</th>
                  <th className="px-4 py-3">Ministry</th>
                  <th className="px-4 py-3">Question & Reply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE1D2]">
                {filteredQuestions.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-4 font-mono text-[0.76rem] text-[#1D1814] tabular-nums">
                      <div className="font-semibold">#{item.questionNumber}</div>
                      <div className="mt-1 text-[0.64rem] text-[#6F6254] uppercase">
                        {item.questionType}
                      </div>
                      <div className="mt-1.5">
                        <VerificationBadge status={item.verificationStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-mono text-[0.64rem] text-[#1A365D] uppercase">
                        {item.house}
                      </div>
                      <div className="mt-1 font-medium text-[#1D1814]">{item.askedBy}</div>
                      <div className="mt-1 font-mono text-[0.68rem] text-[#6F6254]">{item.date}</div>
                    </td>
                    <td className="px-4 py-4 text-[#594E43]">{item.ministry}</td>
                    <td className="px-4 py-4">
                      <p className="text-[#1D1814]">{item.questionText}</p>
                      <div className="mt-3 border-l-2 border-[#DDD2BF] pl-3 text-[#594E43]">
                        <span className="font-mono text-[0.6rem] uppercase text-[#6F6254]">
                          Ministerial Reply:{' '}
                        </span>
                        {item.ministerialAnswer || 'Reply not yet extracted from source PDF.'}
                      </div>
                      <div className="mt-3">
                        <SourceLinks sourceIds={item.sourceIds} sources={report.sources} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* F. Bills and Legislative Activity */}
      <section aria-labelledby="bills-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Legislation
        </p>
        <h2 id="bills-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Bills and Legislative Activity
        </h2>

        {filteredBills.length === 0 ? (
          <p className="mt-4 text-[0.92rem] text-[#6F6254]">
            No verified bill activity is recorded for the current date and filters.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {filteredBills.map((bill) => (
              <article key={bill.id} className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.64rem] font-semibold tracking-[0.1em] text-[#1A365D] uppercase">
                    {bill.house}
                  </span>
                  <span className="rounded-sm border border-[#8F641B]/30 bg-[#C99A45]/12 px-2 py-0.5 font-mono text-[0.62rem] font-medium text-[#6D4B13] uppercase">
                    Stage: {bill.stage}
                  </span>
                  <VerificationBadge status={bill.verificationStatus} />
                </div>
                <h3 className="mt-2 font-serif text-[1.4rem] font-medium text-[#1D1814]">
                  {bill.billName}
                </h3>
                <p className="mt-2 text-[0.92rem] leading-[1.6] text-[#594E43]">
                  {bill.dateActivity}
                </p>
                <p className="mt-2 text-[0.84rem] text-[#594E43]">
                  <span className="font-medium text-[#1D1814]">Ministry / Member:</span>{' '}
                  {bill.ministryOrMember}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <SourceLinks sourceIds={bill.sourceIds} sources={report.sources} />
                  {bill.historyUrl && (
                    <a
                      href={bill.historyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[0.66rem] text-[#22543D] underline underline-offset-4"
                    >
                      Legislative History ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* G. Why This Matters */}
      <section
        aria-labelledby="matters-heading"
        className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/75 p-6 sm:p-8"
      >
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
          Public Implications
        </p>
        <h2 id="matters-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Why This Matters
        </h2>
        <p className="mt-2 max-w-[66ch] text-[0.9rem] text-[#594E43]">
          Separates confirmed statutory or policy consequences from possible future effects, anchored
          strictly to cited parliamentary facts.
        </p>

        {filteredImplications.length === 0 ? (
          <p className="mt-5 text-[0.92rem] text-[#6F6254]">
            No citizen-impact explanations are published for this date yet.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {filteredImplications.map((imp) => (
              <article key={imp.id} className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.6rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase">
                    {imp.consequenceType}
                  </span>
                  <VerificationBadge status={imp.verificationStatus} />
                  {imp.aiAssisted && <EvidenceTag type="AI-Assisted" />}
                </div>
                <h3 className="mt-2 font-serif text-[1.32rem] font-medium text-[#1D1814]">
                  {imp.title}
                </h3>
                <p className="mt-2 text-[0.88rem] text-[#1D1814]">
                  <span className="font-mono text-[0.62rem] uppercase text-[#6F6254]">Fact: </span>
                  {imp.underlyingFact}
                </p>
                <p className="mt-2 text-[0.88rem] leading-[1.58] text-[#594E43]">
                  <span className="font-mono text-[0.62rem] uppercase text-[#6F6254]">Impact: </span>
                  {imp.potentialImpact}
                </p>
                <div className="mt-3">
                  <SourceLinks sourceIds={imp.sourceIds} sources={report.sources} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* H. What Happens Next? */}
      <section aria-labelledby="next-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Scheduled Business (Subject to Change)
        </p>
        <h2 id="next-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          What Happens Next?
        </h2>

        {filteredUpcoming.length === 0 ? (
          <p className="mt-4 text-[0.92rem] text-[#6F6254]">
            No upcoming scheduled business has been loaded yet. Refer to the official Lists of
            Business on <a href="https://sansad.in/ls/business" target="_blank" rel="noreferrer" className="text-[#1A365D] underline underline-offset-4">sansad.in</a> for live revisions.
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
            {filteredUpcoming.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[0.62rem] uppercase">
                    <span className="text-[#1A365D]">{item.house}</span>
                    <span className="text-[#BFB097]">·</span>
                    <span className="text-[#594E43]">{item.scheduledDate}</span>
                    <span className="text-[#BFB097]">·</span>
                    <span className="text-[#6F6254]">{item.category}</span>
                    {item.isRevised && (
                      <span className="rounded-sm border border-[#B85D16]/35 px-1.5 text-[#8C450E]">
                        Revised List
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[0.95rem] font-medium text-[#1D1814]">{item.title}</p>
                  <p className="mt-0.5 font-mono text-[0.64rem] text-[#6F6254]">
                    Published: {item.publishedAt}
                  </p>
                </div>
                <a
                  href={item.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-mono text-[0.66rem] text-[#1A365D] underline underline-offset-4"
                >
                  Official List ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Sources, Secondary References & Revision History */}
      <section aria-labelledby="sources-heading" className="border-t border-[#DDD2BF] pt-10">
        <h2 id="sources-heading" className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
          Source Registry & Update History
        </h2>

        {report.sources.length > 0 ? (
          <div className="mt-5 overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[0.84rem]">
              <thead>
                <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#594E43]">
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">House / Type</th>
                  <th className="px-4 py-3">Version / Hash</th>
                  <th className="px-4 py-3">Retrieved</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE1D2]">
                {report.sources.map((src) => (
                  <tr key={src.id}>
                    <td className="px-4 py-3.5">
                      <a
                        href={src.documentUrl || '#'}
                        target={src.documentUrl ? '_blank' : undefined}
                        rel={src.documentUrl ? 'noreferrer' : undefined}
                        className="font-medium text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4"
                      >
                        {src.title}
                      </a>
                      <div className="mt-0.5 text-[0.78rem] text-[#6F6254]">{src.institution}</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#594E43]">
                      <div>{src.house}</div>
                      <div className="text-[0.76rem] text-[#6F6254]">
                        {src.documentType}
                        {src.isUncorrectedRecord ? ' (Uncorrected)' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[0.7rem] text-[#594E43]">
                      <div>v{src.currentVersion}</div>
                      <div className="text-[#6F6254]">{src.sha256.slice(0, 12)}…</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[0.7rem] text-[#594E43]">
                      {formatTimestamp(src.retrievedAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <VerificationBadge status={src.verificationStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-[0.9rem] text-[#6F6254]">
            No source documents attached for {selectedDate} yet.
          </p>
        )}

        {report.revisions.length > 0 && (
          <div className="mt-6">
            <h3 className="font-mono text-[0.66rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
              Publication & Revision Log
            </h3>
            <ul className="mt-3 divide-y divide-[#EAE1D2] border-y border-[#EAE1D2] text-[0.84rem]">
              {report.revisions.map((rev) => (
                <li key={rev.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="font-medium text-[#1D1814]">{rev.action}</span>
                    <span className="text-[#6F6254]"> — {rev.detail}</span>
                  </div>
                  <div className="shrink-0 font-mono text-[0.66rem] text-[#6F6254]">
                    {rev.actor} · {formatTimestamp(rev.timestamp)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 border-t border-[#EAE1D2] pt-5 text-[0.84rem] text-[#6F6254]">
          Secondary research reference:{' '}
          {SECONDARY_SOURCES.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="text-[#1A365D] underline underline-offset-4"
            >
              {s.name}
            </a>
          ))}{' '}
          — used strictly for contextual reading, never as a substitute for official parliamentary
          records.
        </div>
      </section>
    </div>
  );
}
