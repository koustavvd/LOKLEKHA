import {
  type ArchiveDebate,
  type ArchiveDocument,
  type ArchiveFilters,
  type ArchiveQuestion,
  type ParliamentArchive,
  type RecordClassification,
  type SessionSummary,
} from '../../lib/parliamentArchive';
import {Link} from '../../lib/router';
import {
  ReportStatusBadge,
  SittingStatusBadge,
  VerificationBadge,
} from '../briefing/StatusBadge';
import type {DocumentType, HouseFilter} from '../../data/briefingSchema';

export function formatShortTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
}

function HousePill({house}: {house: string}) {
  const cls =
    house === 'Lok Sabha'
      ? 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]'
      : house === 'Rajya Sabha'
        ? 'border-[#8B2635]/30 bg-[#8B2635]/8 text-[#7A1E2C]'
        : 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]';
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.6rem] font-medium tracking-[0.08em] uppercase ${cls}`}
    >
      {house}
    </span>
  );
}

function ClassificationBadge({type}: {type: RecordClassification}) {
  const cls =
    type === 'Corrected / edited debate'
      ? 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]'
      : type === 'Uncorrected debate'
        ? 'border-[#B85D16]/35 bg-[#B85D16]/8 text-[#8C450E]'
        : type === 'Debate synopsis'
          ? 'border-[#1A365D]/30 bg-[#1A365D]/8 text-[#1A365D]'
          : 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]';
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.6rem] font-medium tracking-[0.06em] uppercase ${cls}`}
    >
      {type}
    </span>
  );
}

export function ArchiveFilterBar({
  filters,
  onChange,
  onClear,
  archive,
  lockHouse,
  showDocType = true,
  showClassification = false,
  showQuestionType = false,
  showMinistry = true,
  showMember = true,
  placeholder = 'Search keywords, MPs, ministers, ministries, bills, topics…',
}: {
  filters: ArchiveFilters;
  onChange: (patch: Partial<ArchiveFilters>) => void;
  onClear: () => void;
  archive: ParliamentArchive;
  lockHouse?: 'Lok Sabha' | 'Rajya Sabha';
  showDocType?: boolean;
  showClassification?: boolean;
  showQuestionType?: boolean;
  showMinistry?: boolean;
  showMember?: boolean;
  placeholder?: string;
}) {
  const hasActiveFilter =
    filters.query.trim() !== '' ||
    (!lockHouse && filters.house !== 'All') ||
    filters.session !== 'All' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.documentType !== 'All' ||
    filters.questionType !== 'All' ||
    filters.classification !== 'All' ||
    filters.ministry !== 'All' ||
    filters.member !== 'All';

  return (
    <div className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/70 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="archive-search-input">
          Search parliamentary archive
        </label>
        <input
          id="archive-search-input"
          type="search"
          value={filters.query}
          onChange={(e) => onChange({query: e.target.value})}
          placeholder={placeholder}
          className="flex-1 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3.5 py-2.5 text-[0.92rem] text-[#1D1814] placeholder:text-[#6F6254] focus:border-[#1A365D] focus:outline-none"
        />
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-4 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.1em] text-[#594E43] hover:border-[#1A365D]/40 hover:text-[#1D1814]"
          >
            Clear Filters
          </button>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {!lockHouse && (
          <select
            aria-label="Filter by House"
            value={filters.house}
            onChange={(e) => onChange({house: e.target.value as HouseFilter})}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">All Houses</option>
            <option value="Lok Sabha">Lok Sabha</option>
            <option value="Rajya Sabha">Rajya Sabha</option>
          </select>
        )}

        <select
          aria-label="Filter by parliamentary session"
          value={filters.session}
          onChange={(e) => onChange({session: e.target.value})}
          className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
        >
          <option value="All">All Sessions ({archive.facets.sessions.length})</option>
          {archive.facets.sessions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="From date"
          value={filters.dateFrom}
          onChange={(e) => onChange({dateFrom: e.target.value})}
          className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 font-mono text-[0.78rem] text-[#1D1814]"
        />

        <input
          type="date"
          aria-label="To date"
          value={filters.dateTo}
          onChange={(e) => onChange({dateTo: e.target.value})}
          className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 font-mono text-[0.78rem] text-[#1D1814]"
        />

        {showDocType && (
          <select
            aria-label="Filter by document type"
            value={filters.documentType}
            onChange={(e) => onChange({documentType: e.target.value as DocumentType | 'All'})}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">All Document Types</option>
            {archive.facets.documentTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}

        {showClassification && (
          <select
            aria-label="Filter by debate record type"
            value={filters.classification}
            onChange={(e) =>
              onChange({classification: e.target.value as RecordClassification | 'All'})
            }
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">All Debate Types</option>
            <option value="Debate synopsis">Debate synopsis</option>
            <option value="Uncorrected debate">Uncorrected debate</option>
            <option value="Corrected / edited debate">Corrected / edited debate</option>
            <option value="Other parliamentary record">Other parliamentary record</option>
          </select>
        )}

        {showQuestionType && (
          <select
            aria-label="Filter by question type"
            value={filters.questionType}
            onChange={(e) =>
              onChange({questionType: e.target.value as 'All' | 'Starred' | 'Unstarred'})
            }
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">Starred & Unstarred</option>
            <option value="Starred">Starred</option>
            <option value="Unstarred">Unstarred</option>
          </select>
        )}

        {showMinistry && (
          <select
            aria-label="Filter by ministry"
            value={filters.ministry}
            onChange={(e) => onChange({ministry: e.target.value})}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">All Ministries ({archive.facets.ministries.length})</option>
            {archive.facets.ministries.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}

        {showMember && (
          <select
            aria-label="Filter by MP or minister"
            value={filters.member}
            onChange={(e) => onChange({member: e.target.value})}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem] text-[#1D1814]"
          >
            <option value="All">All MPs / Ministers ({archive.facets.members.length})</option>
            {archive.facets.members.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

export function CoverageNotice({
  scopeLabel,
  hasArchiveData,
}: {
  scopeLabel: string;
  hasArchiveData: boolean;
}) {
  return (
    <section className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-6 sm:p-7">
      <p className="font-mono text-[0.64rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
        {hasArchiveData ? 'No Matching Records' : 'Archive Coverage Notice'}
      </p>
      <h3 className="mt-2 font-serif text-[1.45rem] font-medium text-[#1D1814]">
        {hasArchiveData
          ? `No ${scopeLabel} match your current search or filters.`
          : `No verified ${scopeLabel} have been ingested yet.`}
      </h3>
      <p className="mt-2 max-w-[68ch] text-[0.9rem] leading-[1.65] text-[#594E43]">
        {hasArchiveData
          ? 'Try clearing filters, expanding your date range, or searching a broader keyword. Result counts reflect only records actually present in LokLekha.'
          : 'Parliament Explorer shares the same source-verified archive as Daily Parliament Briefing. Automated historical bulk collection from sansad.in is not active in the browser, so LokLekha does not display fabricated historical records or fake counts.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          to="/today/parliament/admin"
          className="inline-flex items-center gap-1.5 rounded-sm bg-[#1A365D] px-3.5 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.1em] text-[#FBF8F3] hover:bg-[#152B4A]"
        >
          Ingest Official Documents →
        </Link>
        <a
          href="https://sansad.in"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3.5 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.1em] text-[#1A365D]"
        >
          Open Official sansad.in ↗
        </a>
      </div>
    </section>
  );
}

export function DebateRecordList({items}: {items: ArchiveDebate[]}) {
  return (
    <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
      {items.map((item) => (
        <article key={item.id} className="py-5">
          <div className="flex flex-wrap items-center gap-2">
            <HousePill house={item.house} />
            <ClassificationBadge type={item.classification} />
            <span className="font-mono text-[0.66rem] text-[#6F6254]">{item.date}</span>
            <span className="text-[#BFB097]">·</span>
            <span className="font-mono text-[0.64rem] text-[#594E43]">{item.sessionName}</span>
            <ReportStatusBadge status={item.publicationStatus} />
          </div>
          <h3 className="mt-2 font-serif text-[1.4rem] font-medium leading-[1.22] text-[#1D1814]">
            {item.title}
          </h3>
          <p className="mt-2 max-w-[72ch] text-[0.9rem] leading-[1.6] text-[#594E43]">
            {item.summary}
          </p>
          {item.participants.length > 0 && (
            <p className="mt-2 text-[0.82rem] text-[#594E43]">
              <span className="font-medium text-[#1D1814]">Participants:</span>{' '}
              {item.participants.join(', ')}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-[0.66rem]">
            {item.documentUrl && (
              <a
                href={item.documentUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
              >
                Open Official Document ↗
              </a>
            )}
            <Link
              to={`/today/parliament?date=${item.date}`}
              className="text-[#22543D] underline underline-offset-4"
            >
              Daily Briefing ({item.date}) →
            </Link>
            <span className="text-[#6F6254]">Retrieved: {formatShortTimestamp(item.retrievedAt)}</span>
          </div>
        </article>
      ))}
    </div>
  );
}

export function QuestionArchiveTable({items}: {items: ArchiveQuestion[]}) {
  return (
    <div className="overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
      <table className="w-full min-w-[720px] border-collapse text-left text-[0.87rem]">
        <thead>
          <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#594E43]">
            <th className="px-4 py-3">No. / Type</th>
            <th className="px-4 py-3">House / Date / MP</th>
            <th className="px-4 py-3">Ministry</th>
            <th className="px-4 py-3">Question, Reply & Sources</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EAE1D2]">
          {items.map((row) => {
            const q = row.question;
            return (
              <tr key={row.id} className="align-top">
                <td className="px-4 py-4 font-mono text-[0.76rem] tabular-nums">
                  <div className="font-semibold text-[#1D1814]">#{q.questionNumber}</div>
                  <div className="mt-1 text-[0.62rem] uppercase text-[#6F6254]">
                    {q.questionType}
                  </div>
                  <div className="mt-1.5">
                    <VerificationBadge status={q.verificationStatus} />
                  </div>
                </td>
                <td className="px-4 py-4">
                  <HousePill house={q.house} />
                  <div className="mt-1.5 font-medium text-[#1D1814]">{q.askedBy}</div>
                  <div className="mt-0.5 font-mono text-[0.66rem] text-[#6F6254]">
                    {q.date} · {row.sessionName}
                  </div>
                </td>
                <td className="px-4 py-4 text-[#594E43]">{q.ministry}</td>
                <td className="px-4 py-4">
                  <p className="text-[#1D1814]">{q.questionText}</p>
                  <p className="mt-2 border-l-2 border-[#DDD2BF] pl-3 text-[0.84rem] text-[#594E43]">
                    {q.ministerialAnswer || 'Ministerial reply not yet extracted.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-4 font-mono text-[0.64rem]">
                    {row.sources.map((s) => (
                      <a
                        key={s.id}
                        href={s.documentUrl || '#'}
                        target={s.documentUrl ? '_blank' : undefined}
                        rel={s.documentUrl ? 'noreferrer' : undefined}
                        className="text-[#1A365D] underline underline-offset-4"
                      >
                        {s.title} ↗
                      </a>
                    ))}
                    <Link
                      to={`/today/parliament?date=${q.date}`}
                      className="text-[#22543D] underline underline-offset-4"
                    >
                      Daily Briefing →
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DocumentLibraryList({items}: {items: ArchiveDocument[]}) {
  return (
    <div className="overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
      <table className="w-full min-w-[700px] border-collapse text-left text-[0.85rem]">
        <thead>
          <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#594E43]">
            <th className="px-4 py-3">Document & Institution</th>
            <th className="px-4 py-3">House / Type</th>
            <th className="px-4 py-3">Sitting Date / Session</th>
            <th className="px-4 py-3">Version / Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EAE1D2]">
          {items.map((entry) => {
            const s = entry.source;
            return (
              <tr key={entry.id}>
                <td className="px-4 py-3.5">
                  {s.documentUrl ? (
                    <a
                      href={s.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
                    >
                      {s.title} ↗
                    </a>
                  ) : (
                    <span className="font-medium text-[#1D1814]">{s.title}</span>
                  )}
                  <div className="mt-0.5 text-[0.78rem] text-[#6F6254]">{s.institution}</div>
                  <div className="mt-1 font-mono text-[0.62rem] text-[#6F6254]">
                    {entry.linkedCount} linked record(s) ·{' '}
                    <Link
                      to={`/today/parliament?date=${entry.briefingDate}`}
                      className="text-[#22543D] underline underline-offset-4"
                    >
                      Briefing {entry.briefingDate}
                    </Link>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <HousePill house={s.house} />
                  <div className="mt-1 text-[0.8rem] text-[#594E43]">
                    {s.documentType}
                    {s.isUncorrectedRecord ? ' (Uncorrected)' : ''}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono text-[0.72rem] text-[#594E43]">
                  <div>{s.parliamentaryDate || entry.briefingDate}</div>
                  <div className="mt-0.5 text-[#6F6254]">{entry.sessionName}</div>
                </td>
                <td className="px-4 py-3.5">
                  <VerificationBadge status={s.verificationStatus} />
                  <div className="mt-1 font-mono text-[0.64rem] text-[#6F6254]">
                    v{s.currentVersion} · {s.sha256.slice(0, 10)}…
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SessionTimeline({sessions}: {sessions: SessionSummary[]}) {
  if (sessions.length === 0) return null;
  return (
    <div className="space-y-6">
      {sessions.map((session) => (
        <article
          key={session.sessionName}
          className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE1D2] pb-3">
            <div>
              <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#6F6254]">
                Parliamentary Session
              </p>
              <h3 className="mt-0.5 font-serif text-[1.45rem] font-medium text-[#1D1814]">
                {session.sessionName}
              </h3>
            </div>
            <div className="font-mono text-[0.66rem] text-[#594E43]">
              {session.sittings.length} house-date record(s) · {session.totalDocuments} doc(s)
            </div>
          </div>
          <ul className="mt-3 divide-y divide-[#EAE1D2]">
            {session.sittings.map((sit) => (
              <li
                key={`${session.sessionName}-${sit.date}-${sit.house}`}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.76rem] font-medium text-[#1D1814]">
                    {sit.date}
                  </span>
                  <HousePill house={sit.house} />
                  <SittingStatusBadge status={sit.sittingStatus} />
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[0.64rem] text-[#6F6254]">
                  <span>{sit.documentCount} docs</span>
                  <span>{sit.debateCount} debates</span>
                  <span>{sit.questionCount} Q&A</span>
                  <Link
                    to={`/today/parliament?date=${sit.date}`}
                    className="text-[#1A365D] underline underline-offset-4"
                  >
                    Open Briefing →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
