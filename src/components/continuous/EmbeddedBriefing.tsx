import {useEffect, useMemo, useState} from 'react';
import {
  type HouseFilter,
  OFFICIAL_PARLIAMENT_PORTALS,
  REPORT_STATUS_META,
} from '../../data/briefingSchema';
import {getReportForDate, getSortedDates, loadBriefings} from '../../lib/briefingStore';
import {Link} from '../../lib/router';
import {
  ReportStatusBadge,
  SittingStatusBadge,
  VerificationBadge,
} from '../briefing/StatusBadge';
import {EvidenceTag} from '../platform/EvidenceTag';
import {SectionReveal} from './SectionReveal';

function formatReadableDate(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

interface EmbeddedBriefingProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

/** SECTION 04 — DAILY PARLIAMENT BRIEFING (Fully interactive, embedded directly inside '/') */
export function EmbeddedBriefing({selectedDate, onSelectDate}: EmbeddedBriefingProps) {
  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPanel, setExpandedPanel] = useState<'none' | 'discussions' | 'qa' | 'bills' | 'sources'>('none');

  useEffect(() => {
    const refresh = () => setBriefings(loadBriefings());
    window.addEventListener('loklekha:briefings-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('loklekha:briefings-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const availableDates = useMemo(() => getSortedDates(briefings), [briefings]);
  const report = useMemo(() => getReportForDate(briefings, selectedDate), [briefings, selectedDate]);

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

  const q = searchQuery.trim().toLowerCase();
  const matchHouse = (h: 'Lok Sabha' | 'Rajya Sabha') => houseFilter === 'All' || houseFilter === h;
  const matchQ = (...parts: (string | string[] | undefined)[]) =>
    !q ||
    parts.some((p) =>
      Array.isArray(p) ? p.some((x) => x.toLowerCase().includes(q)) : p?.toLowerCase().includes(q),
    );

  const developments = report.keyDevelopments.filter(
    (d) => matchHouse(d.house) && matchQ(d.headline, d.whatHappened, d.whyItMatters, d.participants),
  );
  const discussions = report.discussions.filter(
    (d) => matchHouse(d.house) && matchQ(d.topic, d.whatWasDiscussed, d.participants),
  );
  const questions = report.questions.filter(
    (item) =>
      matchHouse(item.house) &&
      matchQ(item.questionNumber, item.questionText, item.ministry, item.askedBy, item.ministerialAnswer),
  );
  const bills = report.bills.filter(
    (b) => matchHouse(b.house) && matchQ(b.billName, b.stage, b.dateActivity, b.ministryOrMember),
  );

  const hasContent =
    report.keyDevelopments.length > 0 ||
    report.discussions.length > 0 ||
    report.questions.length > 0 ||
    report.bills.length > 0 ||
    report.sources.length > 0;

  return (
    <section
      id="section-briefing"
      aria-labelledby="embedded-briefing-heading"
      className="bg-[#FBF8F3] text-[#1D1814]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-24">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD2BF] pb-7">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#B85D16] uppercase">
                04 · Daily Parliament Briefing
              </p>
              <h2
                id="embedded-briefing-heading"
                className="mt-2 font-serif text-[clamp(2.2rem,4.4vw,3.5rem)] font-medium leading-[1.06]"
              >
                Your Parliament. Explained.
              </h2>
              <p className="mt-2.5 max-w-[60ch] text-[0.98rem] leading-[1.66] text-[#594E43]">
                {formatReadableDate(selectedDate)} ·{' '}
                {report.sessionName || 'Session not yet verified for this date'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ReportStatusBadge status={report.publicationStatus} />
              <Link
                to="/today/parliament/admin"
                className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1 font-mono text-[0.62rem] font-medium uppercase tracking-[0.1em] text-[#1A365D] hover:border-[#1A365D]/40"
              >
                Review Console →
              </Link>
            </div>
          </div>
        </SectionReveal>

        {/* Controls */}
        <div className="mt-6 flex flex-col gap-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/70 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!prevAvailable}
              onClick={() => prevAvailable && onSelectDate(prevAvailable)}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.66rem] text-[#1D1814] disabled:opacity-40"
            >
              ← Prev
            </button>
            <input
              type="date"
              aria-label="Select briefing date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.78rem] text-[#1D1814]"
            />
            <button
              type="button"
              disabled={!nextAvailable}
              onClick={() => nextAvailable && onSelectDate(nextAvailable)}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.66rem] text-[#1D1814] disabled:opacity-40"
            >
              Next →
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Briefing House filter" className="flex rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-0.5">
              {(['All', 'Lok Sabha', 'Rajya Sabha'] as HouseFilter[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={houseFilter === h}
                  onClick={() => setHouseFilter(h)}
                  className={`rounded-sm px-3 py-1 font-mono text-[0.64rem] uppercase ${
                    houseFilter === h ? 'bg-[#1A365D] text-[#FBF8F3]' : 'text-[#594E43]'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search daily briefing"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search today’s record…"
              className="w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 text-[0.84rem] sm:w-56"
            />
          </div>
        </div>

        {/* Distinct House status rows */}
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {(['Lok Sabha', 'Rajya Sabha'] as const).map((house) => {
            if (houseFilter !== 'All' && houseFilter !== house) return null;
            const info = report.houses[house];
            const accent = house === 'Lok Sabha' ? '#22543D' : '#8B2635';
            const portals = OFFICIAL_PARLIAMENT_PORTALS.filter((p) => p.house === house);
            return (
              <div
                key={house}
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5"
                style={{borderTopWidth: '3px', borderTopColor: accent}}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono text-[0.76rem] font-semibold tracking-[0.16em] uppercase">
                    {house}
                  </h3>
                  <SittingStatusBadge status={info.sittingStatus} />
                </div>
                <p className="mt-2.5 text-[0.88rem] leading-[1.6] text-[#594E43]">
                  {info.businessSummary || info.statusNote}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 font-mono text-[0.64rem] text-[#1A365D]">
                  {portals.slice(0, 2).map((p) => (
                    <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      {p.name} ↗
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Honest empty state vs verified content */}
        {!hasContent ? (
          <div className="mt-6 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/60 p-6">
            <p className="font-mono text-[0.62rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
              {REPORT_STATUS_META[report.publicationStatus].label} · {selectedDate}
            </p>
            <p className="mt-2 max-w-[70ch] text-[0.92rem] leading-[1.66] text-[#594E43]">
              No verified parliamentary records are loaded for this date yet. Not every calendar
              day is a sitting day, and LokLekha never fabricates proceedings, debates, or Q&A.
              Upload and verify official documents inside the Review Console to populate this
              briefing live.
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {developments.length > 0 && (
              <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
                {developments.map((d) => (
                  <article key={d.id} className="py-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[0.62rem] uppercase text-[#1A365D]">{d.house}</span>
                      <VerificationBadge status={d.verificationStatus} />
                      {d.aiAssisted && <EvidenceTag type="AI-Assisted" />}
                    </div>
                    <h3 className="mt-1.5 font-serif text-[1.45rem] font-medium">{d.headline}</h3>
                    <p className="mt-1.5 max-w-[70ch] text-[0.9rem] text-[#594E43]">{d.whatHappened}</p>
                    {d.whyItMatters && (
                      <p className="mt-2 border-l-2 border-[#C99A45] pl-3 text-[0.86rem] text-[#1D1814]">
                        <strong>Why it matters:</strong> {d.whyItMatters}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}

            {/* Expandable in-page drawers for Debates, Q&A, Bills, Sources */}
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['discussions', `Discussions (${discussions.length})`],
                  ['qa', `Questions & Answers (${questions.length})`],
                  ['bills', `Bills (${bills.length})`],
                  ['sources', `Sources & History (${report.sources.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setExpandedPanel((c) => (c === key ? 'none' : key))}
                  className={`rounded-sm border px-3.5 py-2 font-mono text-[0.64rem] uppercase tracking-[0.08em] ${
                    expandedPanel === key
                      ? 'border-[#1A365D] bg-[#1A365D] text-[#FBF8F3]'
                      : 'border-[#DDD2BF] bg-[#F3EDE2] text-[#1D1814]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {expandedPanel === 'discussions' && (
              <div className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/50 p-5">
                {discussions.length === 0 ? (
                  <p className="text-[0.88rem] text-[#6F6254]">No verified discussions for this filter.</p>
                ) : (
                  discussions.map((disc) => (
                    <div key={disc.id} className="border-b border-[#DDD2BF] pb-3 last:border-0 last:pb-0">
                      <h4 className="font-serif text-[1.25rem] font-medium">{disc.topic}</h4>
                      <p className="mt-1 text-[0.88rem] text-[#594E43]">{disc.whatWasDiscussed}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {expandedPanel === 'qa' && (
              <div className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/50 p-5">
                {questions.length === 0 ? (
                  <p className="text-[0.88rem] text-[#6F6254]">No questions for this filter.</p>
                ) : (
                  questions.map((item) => (
                    <div key={item.id} className="border-b border-[#DDD2BF] pb-3 last:border-0 last:pb-0">
                      <div className="font-mono text-[0.64rem] text-[#1A365D]">
                        #{item.questionNumber} · {item.questionType} · {item.house} · {item.ministry}
                      </div>
                      <p className="mt-1 text-[0.88rem] text-[#1D1814]">{item.questionText}</p>
                      <p className="mt-1 text-[0.84rem] text-[#594E43]">
                        {item.ministerialAnswer || 'Ministerial reply not yet extracted.'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {expandedPanel === 'bills' && (
              <div className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/50 p-5">
                {bills.length === 0 ? (
                  <p className="text-[0.88rem] text-[#6F6254]">No bill activity for this filter.</p>
                ) : (
                  bills.map((b) => (
                    <div key={b.id} className="border-b border-[#DDD2BF] pb-3 last:border-0 last:pb-0">
                      <div className="font-medium text-[#1D1814]">{b.billName}</div>
                      <div className="font-mono text-[0.64rem] text-[#6F6254]">
                        {b.house} · Stage: {b.stage}
                      </div>
                      <p className="mt-1 text-[0.86rem] text-[#594E43]">{b.dateActivity}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {expandedPanel === 'sources' && (
              <div className="space-y-2 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/50 p-5 font-mono text-[0.7rem]">
                {report.sources.map((s) => (
                  <div key={s.id} className="flex flex-wrap justify-between gap-2 border-b border-[#DDD2BF] pb-2 last:border-0 last:pb-0">
                    <a href={s.documentUrl || '#'} target="_blank" rel="noreferrer" className="text-[#1A365D] underline underline-offset-4">
                      {s.title} ({s.documentType}) ↗
                    </a>
                    <span className="text-[#6F6254]">
                      v{s.currentVersion} · {s.sha256.slice(0, 12)}…
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
