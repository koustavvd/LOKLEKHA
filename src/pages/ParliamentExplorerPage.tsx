import {useEffect, useMemo, useState} from 'react';
import {OFFICIAL_PARLIAMENT_PORTALS} from '../data/briefingSchema';
import {findPrimarySection} from '../data/navigation';
import {loadBriefings} from '../lib/briefingStore';
import {
  type ArchiveFilters,
  DEFAULT_FILTERS,
  buildParliamentArchive,
  searchParliamentArchive,
} from '../lib/parliamentArchive';
import {Link} from '../lib/router';
import {
  ArchiveFilterBar,
  CoverageNotice,
  DebateRecordList,
  DocumentLibraryList,
  QuestionArchiveTable,
  SessionTimeline,
} from '../components/parliament/ArchiveRecords';
import {PageHeader} from '../components/platform/PageHeader';
import {SectionSubnav} from '../components/platform/SectionSubnav';

type ResultTab = 'all' | 'debates' | 'questions' | 'documents' | 'bills' | 'developments';
const PAGE_SIZE = 20;

export function ParliamentExplorerPage() {
  const section = findPrimarySection('/parliament')!;
  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [filters, setFilters] = useState<ArchiveFilters>(DEFAULT_FILTERS);
  const [tab, setTab] = useState<ResultTab>('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    const refresh = () => setBriefings(loadBriefings());
    window.addEventListener('loklekha:briefings-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('loklekha:briefings-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const archive = useMemo(() => buildParliamentArchive(briefings), [briefings]);
  const results = useMemo(() => searchParliamentArchive(archive, filters), [archive, filters]);

  const updateFilters = (patch: Partial<ArchiveFilters>) => {
    setFilters((prev) => ({...prev, ...patch}));
    setVisibleLimit(PAGE_SIZE);
  };

  const hasArchiveData = archive.reports.length > 0;
  const tabCounts: Record<ResultTab, number> = {
    all: results.total,
    debates: results.debates.length,
    questions: results.questions.length,
    documents: results.documents.length,
    bills: results.bills.length,
    developments: results.developments.length,
  };

  return (
    <div className="space-y-12">
      <div>
        <PageHeader
          breadcrumbs={[{label: 'Today', to: '/today'}, {label: 'Parliament'}]}
          eyebrow="Parliament Explorer · Public Archive"
          title="Explore India’s Parliament"
          description="Search parliamentary proceedings, questions, debates and legislative records. Discover what happened inside India’s two Houses."
          accent="#1A365D"
          meta={
            hasArchiveData
              ? `${archive.reports.length} Sitting Date(s) Indexed`
              : '0 Records Ingested Yet'
          }
        />

        <SectionSubnav section={section} />

        {/* Prominent multi-facet search interface */}
        <ArchiveFilterBar
          filters={filters}
          onChange={updateFilters}
          onClear={() => {
            setFilters(DEFAULT_FILTERS);
            setVisibleLimit(PAGE_SIZE);
          }}
          archive={archive}
          showDocType
          showClassification
          showQuestionType
          showMinistry
          showMember
        />
      </div>

      {/* Live Search Results (always real counts — never fake placeholders) */}
      <section aria-labelledby="results-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD2BF] pb-4">
          <div>
            <p className="font-mono text-[0.64rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Archive Results
            </p>
            <h2 id="results-heading" className="mt-1 font-serif text-[1.65rem] font-medium text-[#1D1814]">
              {results.total} {results.total === 1 ? 'record' : 'records'} found
            </h2>
          </div>

          <div role="tablist" aria-label="Filter result category" className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['debates', 'Debates'],
                ['questions', 'Q&A'],
                ['documents', 'Documents'],
                ['bills', 'Bills'],
                ['developments', 'Developments'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={tab === key}
                onClick={() => {
                  setTab(key);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`rounded-sm border px-2.5 py-1 font-mono text-[0.62rem] font-medium uppercase tracking-[0.06em] transition-colors ${
                  tab === key
                    ? 'border-[#1A365D] bg-[#1A365D] text-[#FBF8F3]'
                    : 'border-[#DDD2BF] bg-[#FBF8F3] text-[#594E43] hover:text-[#1D1814]'
                }`}
              >
                {label} ({tabCounts[key]})
              </button>
            ))}
          </div>
        </div>

        {tabCounts[tab] === 0 ? (
          <CoverageNotice
            scopeLabel={tab === 'all' ? 'parliamentary records' : tab}
            hasArchiveData={hasArchiveData}
          />
        ) : (
          <div className="space-y-8">
            {(tab === 'all' || tab === 'debates') && results.debates.length > 0 && (
              <div>
                <h3 className="mb-3 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#594E43]">
                  Debates & Proceedings ({results.debates.length})
                </h3>
                <DebateRecordList items={results.debates.slice(0, visibleLimit)} />
              </div>
            )}

            {(tab === 'all' || tab === 'questions') && results.questions.length > 0 && (
              <div>
                <h3 className="mb-3 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#594E43]">
                  Questions & Answers ({results.questions.length})
                </h3>
                <QuestionArchiveTable items={results.questions.slice(0, visibleLimit)} />
              </div>
            )}

            {(tab === 'all' || tab === 'documents') && results.documents.length > 0 && (
              <div>
                <h3 className="mb-3 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#594E43]">
                  Official Document Library ({results.documents.length})
                </h3>
                <DocumentLibraryList items={results.documents.slice(0, visibleLimit)} />
              </div>
            )}

            {(tab === 'all' || tab === 'bills') && results.bills.length > 0 && (
              <div>
                <h3 className="mb-3 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#594E43]">
                  Bill References in Proceedings ({results.bills.length})
                </h3>
                <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
                  {results.bills.slice(0, visibleLimit).map((b) => (
                    <article key={b.id} className="py-4">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[0.62rem] uppercase text-[#594E43]">
                        <span className="text-[#1A365D]">{b.bill.house}</span>
                        <span>·</span>
                        <span>{b.bill.stage}</span>
                        <span>·</span>
                        <span>{b.date}</span>
                      </div>
                      <h4 className="mt-1 font-serif text-[1.3rem] font-medium text-[#1D1814]">
                        {b.bill.billName}
                      </h4>
                      <p className="mt-1 text-[0.88rem] text-[#594E43]">{b.bill.dateActivity}</p>
                      <div className="mt-2 font-mono text-[0.64rem]">
                        <Link
                          to={`/today/parliament?date=${b.date}`}
                          className="text-[#22543D] underline underline-offset-4"
                        >
                          Open Daily Briefing ({b.date}) →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {(tab === 'all' || tab === 'developments') && results.developments.length > 0 && (
              <div>
                <h3 className="mb-3 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#594E43]">
                  Key Developments ({results.developments.length})
                </h3>
                <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
                  {results.developments.slice(0, visibleLimit).map((d) => (
                    <article key={d.id} className="py-4">
                      <div className="font-mono text-[0.62rem] uppercase text-[#594E43]">
                        {d.dev.house} · {d.dev.date} · {d.sessionName}
                      </div>
                      <h4 className="mt-1 font-serif text-[1.3rem] font-medium text-[#1D1814]">
                        {d.dev.headline}
                      </h4>
                      <p className="mt-1 text-[0.88rem] text-[#594E43]">{d.dev.whatHappened}</p>
                      <div className="mt-2 font-mono text-[0.64rem]">
                        <Link
                          to={`/today/parliament?date=${d.dev.date}`}
                          className="text-[#22543D] underline underline-offset-4"
                        >
                          Open Daily Briefing ({d.dev.date}) →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {tabCounts[tab] > visibleLimit && (
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-4 py-2 font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[#1A365D] hover:border-[#1A365D]/40"
              >
                Load more ({tabCounts[tab] - visibleLimit} remaining)
              </button>
            )}
          </div>
        )}
      </section>

      {/* Two Distinct House Entry Points */}
      <section aria-labelledby="two-houses-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Explore by House
        </p>
        <h2 id="two-houses-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Two Houses. One Public Record.
        </h2>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {(
            [
              {
                house: 'Lok Sabha' as const,
                subtitle: 'House of the People',
                to: '/parliament/lok-sabha',
                accent: '#22543D',
                desc: 'Explore session-wise records, daily proceedings, debates, Starred/Unstarred questions, bulletins, and bill activity in Lok Sabha.',
              },
              {
                house: 'Rajya Sabha' as const,
                subtitle: 'Council of States',
                to: '/parliament/rajya-sabha',
                accent: '#8B2635',
                desc: 'Explore equivalent parliamentary records, discussions, questions, and official publications in Rajya Sabha — availability varies independently.',
              },
            ]
          ).map((h) => {
            const docCount = archive.documents.filter(
              (d) => d.source.house === h.house || d.source.house === 'Both Houses',
            ).length;
            const qCount = archive.questions.filter((q) => q.question.house === h.house).length;
            const dCount = archive.debates.filter(
              (d) => d.house === h.house || d.house === 'Both Houses',
            ).length;
            const portals = OFFICIAL_PARLIAMENT_PORTALS.filter((p) => p.house === h.house);

            return (
              <article
                key={h.house}
                className="flex flex-col rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6"
                style={{borderTopWidth: '3px', borderTopColor: h.accent}}
              >
                <p className="font-mono text-[0.62rem] tracking-[0.12em] text-[#6F6254] uppercase">
                  {h.subtitle}
                </p>
                <h3 className="mt-1 font-serif text-[1.8rem] font-medium text-[#1D1814]">
                  <Link to={h.to} className="hover:text-[#1A365D] hover:underline hover:underline-offset-4">
                    {h.house}
                  </Link>
                </h3>
                <p className="mt-2.5 text-[0.9rem] leading-[1.62] text-[#594E43]">{h.desc}</p>

                <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-[#EAE1D2] pt-4 font-mono text-[0.72rem] tabular-nums">
                  <div>
                    <dt className="text-[0.58rem] uppercase text-[#6F6254]">Docs</dt>
                    <dd className="mt-0.5 font-semibold text-[#1D1814]">{docCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.58rem] uppercase text-[#6F6254]">Debates</dt>
                    <dd className="mt-0.5 font-semibold text-[#1D1814]">{dCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.58rem] uppercase text-[#6F6254]">Q&A</dt>
                    <dd className="mt-0.5 font-semibold text-[#1D1814]">{qCount}</dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE1D2] pt-4">
                  <Link
                    to={h.to}
                    className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[#1A365D] hover:underline hover:underline-offset-4"
                  >
                    Open {h.house} →
                  </Link>
                  <a
                    href={portals[0].url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[0.64rem] text-[#6F6254] underline underline-offset-4 hover:text-[#1D1814]"
                  >
                    Official Portal ↗
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Session Explorer Timeline */}
      <section aria-labelledby="sessions-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Chronological View
        </p>
        <h2 id="sessions-heading" className="mt-1.5 font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Session Explorer
        </h2>
        <p className="mt-2 max-w-[66ch] text-[0.9rem] text-[#594E43]">
          Displays only sessions and sitting dates present in verified or ingested official records.
          Distinctly separates verified sitting days, non-sitting days, recesses, and adjournments.
        </p>

        <div className="mt-6">
          {archive.sessions.length > 0 ? (
            <SessionTimeline sessions={archive.sessions} />
          ) : (
            <CoverageNotice scopeLabel="session timelines" hasArchiveData={false} />
          )}
        </div>
      </section>
    </div>
  );
}
