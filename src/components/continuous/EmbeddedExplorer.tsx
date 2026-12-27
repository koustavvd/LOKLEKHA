import {useEffect, useMemo, useState} from 'react';
import {loadBriefings} from '../../lib/briefingStore';
import {
  type ArchiveFilters,
  DEFAULT_FILTERS,
  buildParliamentArchive,
  searchParliamentArchive,
} from '../../lib/parliamentArchive';
import {
  ArchiveFilterBar,
  CoverageNotice,
  DebateRecordList,
  DocumentLibraryList,
  QuestionArchiveTable,
  SessionTimeline,
} from '../parliament/ArchiveRecords';
import {SectionReveal} from './SectionReveal';

type ExplorerTab = 'all' | 'debates' | 'questions' | 'documents' | 'sessions';

/** SECTION 05 — PARLIAMENT EXPLORER (Integrated inside the single continuous page) */
export function EmbeddedExplorer({onOpenBriefingDate}: {onOpenBriefingDate: (date: string) => void}) {
  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [filters, setFilters] = useState<ArchiveFilters>(DEFAULT_FILTERS);
  const [tab, setTab] = useState<ExplorerTab>('all');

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
  const hasData = archive.reports.length > 0;

  return (
    <section
      id="section-explorer"
      aria-labelledby="embedded-explorer-heading"
      className="bg-[#F3EDE2] text-[#1D1814]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-24">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8CBB5] pb-7">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#1A365D] uppercase">
                05 · Parliament Explorer
              </p>
              <h2
                id="embedded-explorer-heading"
                className="mt-2 font-serif text-[clamp(2.2rem,4.4vw,3.5rem)] font-medium leading-[1.06]"
              >
                Explore India’s Parliament
              </h2>
              <p className="mt-2.5 max-w-[62ch] text-[0.96rem] leading-[1.66] text-[#594E43]">
                Search debates, Starred/Unstarred questions, official documents, and session-wise
                sittings directly across Lok Sabha and Rajya Sabha — sharing the same verified
                archive as Daily Briefing.
              </p>
            </div>
            <span className="rounded-sm border border-[#D8CBB5] bg-[#FBF8F3] px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#594E43]">
              {results.total} real record(s) matched
            </span>
          </div>
        </SectionReveal>

        <div className="mt-7">
          <ArchiveFilterBar
            filters={filters}
            onChange={(patch) => setFilters((prev) => ({...prev, ...patch}))}
            onClear={() => setFilters(DEFAULT_FILTERS)}
            archive={archive}
            showDocType
            showClassification
            showQuestionType
            showMinistry
            showMember
          />
        </div>

        <div role="tablist" aria-label="Explorer sections" className="mt-6 flex flex-wrap gap-2">
          {(
            [
              ['all', `All (${results.total})`],
              ['debates', `Debates (${results.debates.length})`],
              ['questions', `Q&A (${results.questions.length})`],
              ['documents', `Documents (${results.documents.length})`],
              ['sessions', `Sessions (${archive.sessions.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-sm border px-3 py-1.5 font-mono text-[0.64rem] uppercase tracking-[0.08em] ${
                tab === key
                  ? 'border-[#1A365D] bg-[#1A365D] text-[#FBF8F3]'
                  : 'border-[#D8CBB5] bg-[#FBF8F3] text-[#594E43]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-8">
          {tab === 'sessions' ? (
            archive.sessions.length > 0 ? (
              <SessionTimeline sessions={archive.sessions} />
            ) : (
              <CoverageNotice scopeLabel="session timelines" hasArchiveData={hasData} />
            )
          ) : results.total === 0 ? (
            <CoverageNotice scopeLabel="parliamentary records" hasArchiveData={hasData} />
          ) : (
            <>
              {(tab === 'all' || tab === 'debates') && results.debates.length > 0 && (
                <DebateRecordList items={results.debates.slice(0, 12)} />
              )}
              {(tab === 'all' || tab === 'questions') && results.questions.length > 0 && (
                <QuestionArchiveTable items={results.questions.slice(0, 12)} />
              )}
              {(tab === 'all' || tab === 'documents') && results.documents.length > 0 && (
                <DocumentLibraryList items={results.documents.slice(0, 12)} />
              )}
            </>
          )}

          {archive.reports.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#D8CBB5] pt-4 font-mono text-[0.64rem] text-[#594E43]">
              <span className="uppercase">Jump to briefing date:</span>
              {archive.reports.slice(0, 6).map((r) => (
                <button
                  key={r.date}
                  type="button"
                  onClick={() => onOpenBriefingDate(r.date)}
                  className="rounded-sm border border-[#D8CBB5] bg-[#FBF8F3] px-2.5 py-1 text-[#1A365D] hover:border-[#1A365D]/40"
                >
                  {r.date} ↑
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
