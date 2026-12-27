import {useEffect, useMemo, useState} from 'react';
import {type House, OFFICIAL_PARLIAMENT_PORTALS} from '../data/briefingSchema';
import {findPrimarySection, findSubRoute} from '../data/navigation';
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

export type ParliamentViewMode =
  | 'lok-sabha'
  | 'rajya-sabha'
  | 'proceedings'
  | 'debates'
  | 'questions';

const VIEW_PATHS: Record<ParliamentViewMode, string> = {
  'lok-sabha': '/parliament/lok-sabha',
  'rajya-sabha': '/parliament/rajya-sabha',
  proceedings: '/parliament/proceedings',
  debates: '/parliament/debates',
  questions: '/parliament/questions',
};

export function ParliamentSubPage({mode}: {mode: ParliamentViewMode}) {
  const path = VIEW_PATHS[mode];
  const section = findPrimarySection('/parliament')!;
  const sub = findSubRoute(path)?.sub;
  const lockHouse: House | undefined =
    mode === 'lok-sabha' ? 'Lok Sabha' : mode === 'rajya-sabha' ? 'Rajya Sabha' : undefined;

  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [filters, setFilters] = useState<ArchiveFilters>({
    ...DEFAULT_FILTERS,
    house: lockHouse ?? 'All',
  });

  useEffect(() => {
    setFilters({...DEFAULT_FILTERS, house: lockHouse ?? 'All'});
  }, [lockHouse]);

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
  const hasArchiveData = archive.reports.length > 0;

  const updateFilters = (patch: Partial<ArchiveFilters>) => {
    setFilters((prev) => ({...prev, ...patch, house: lockHouse ?? patch.house ?? prev.house}));
  };

  const resetFilters = () => setFilters({...DEFAULT_FILTERS, house: lockHouse ?? 'All'});

  const portals = lockHouse
    ? OFFICIAL_PARLIAMENT_PORTALS.filter((p) => p.house === lockHouse)
    : OFFICIAL_PARLIAMENT_PORTALS;

  const houseSessions = lockHouse
    ? archive.sessions
        .map((s) => ({...s, sittings: s.sittings.filter((sit) => sit.house === lockHouse)}))
        .filter((s) => s.sittings.length > 0)
    : archive.sessions;

  const pageAccent =
    mode === 'lok-sabha' ? '#22543D' : mode === 'rajya-sabha' ? '#8B2635' : '#1A365D';

  const pageTitle =
    mode === 'proceedings'
      ? 'Proceedings & Document Library'
      : sub?.label ?? section.label;

  return (
    <div className="space-y-10">
      <div>
        <PageHeader
          breadcrumbs={[
            {label: 'Today', to: '/today'},
            {label: 'Parliament', to: '/parliament'},
            {label: sub?.shortLabel ?? pageTitle},
          ]}
          eyebrow={sub?.eyebrow ?? 'PARLIAMENT EXPLORER'}
          title={pageTitle}
          description={sub?.description ?? section.summary}
          accent={pageAccent}
          meta={
            lockHouse
              ? `${lockHouse} · Independent Coverage`
              : mode === 'debates'
                ? 'Synopsis / Uncorrected / Edited Distinguished'
                : 'Shared Public Record'
          }
        />

        <SectionSubnav section={section} />

        <ArchiveFilterBar
          filters={filters}
          onChange={updateFilters}
          onClear={resetFilters}
          archive={archive}
          lockHouse={lockHouse}
          showDocType={mode !== 'questions' && mode !== 'debates'}
          showClassification={mode === 'debates'}
          showQuestionType={mode === 'questions'}
          showMinistry={mode === 'questions' || Boolean(lockHouse)}
          showMember={mode !== 'proceedings'}
        />
      </div>

      {/* Mode-specific main content */}
      {mode === 'questions' && (
        <section className="space-y-4">
          <h2 className="font-serif text-[1.7rem] font-medium text-[#1D1814]">
            Questions & Answers ({results.questions.length})
          </h2>
          {results.questions.length > 0 ? (
            <QuestionArchiveTable items={results.questions} />
          ) : (
            <CoverageNotice scopeLabel="parliamentary questions" hasArchiveData={hasArchiveData} />
          )}
        </section>
      )}

      {mode === 'debates' && (
        <section className="space-y-4">
          <h2 className="font-serif text-[1.7rem] font-medium text-[#1D1814]">
            Debates & Proceedings ({results.debates.length})
          </h2>
          <p className="max-w-[70ch] text-[0.88rem] text-[#594E43]">
            LokLekha distinguishes <strong>Debate synopses</strong>,{' '}
            <strong>Uncorrected debates</strong>, and <strong>Corrected / edited debates</strong>.
            Full searchable transcripts are never invented when only a synopsis is attached.
          </p>
          {results.debates.length > 0 ? (
            <DebateRecordList items={results.debates} />
          ) : (
            <CoverageNotice scopeLabel="debate records" hasArchiveData={hasArchiveData} />
          )}
        </section>
      )}

      {mode === 'proceedings' && (
        <div className="space-y-12">
          <section className="space-y-4">
            <h2 className="font-serif text-[1.75rem] font-medium text-[#1D1814]">
              Chronological Sitting Timeline
            </h2>
            {houseSessions.length > 0 ? (
              <SessionTimeline sessions={houseSessions} />
            ) : (
              <CoverageNotice scopeLabel="sitting proceedings" hasArchiveData={hasArchiveData} />
            )}
          </section>

          <section className="space-y-4 border-t border-[#DDD2BF] pt-10">
            <h2 className="font-serif text-[1.75rem] font-medium text-[#1D1814]">
              Official Document Library ({results.documents.length})
            </h2>
            <p className="max-w-[70ch] text-[0.88rem] text-[#594E43]">
              Covers Lists of Business, Bulletins, Questions & Answers, Debates, Bill documents,
              Committee reports, and other official parliamentary publications. Original documents
              always open at their official source URL.
            </p>
            {results.documents.length > 0 ? (
              <DocumentLibraryList items={results.documents} />
            ) : (
              <CoverageNotice scopeLabel="official documents" hasArchiveData={hasArchiveData} />
            )}
          </section>
        </div>
      )}

      {(mode === 'lok-sabha' || mode === 'rajya-sabha') && (
        <div className="space-y-12">
          {/* Quick access row */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {label: 'Documents', count: results.documents.length, to: '/parliament/proceedings'},
              {label: 'Debates', count: results.debates.length, to: '/parliament/debates'},
              {label: 'Questions & Answers', count: results.questions.length, to: '/parliament/questions'},
              {label: 'Bill References', count: results.bills.length, to: '/parliament/bills'},
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-4 transition-colors hover:border-[#1A365D]/40 hover:bg-[#F3EDE2]/60"
              >
                <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#6F6254]">
                  {item.label}
                </p>
                <p className="mt-1 font-serif text-[1.9rem] font-medium text-[#1D1814] tabular-nums">
                  {item.count}
                </p>
              </Link>
            ))}
          </div>

          <section className="space-y-4">
            <h2 className="font-serif text-[1.7rem] font-medium text-[#1D1814]">
              {lockHouse} Sessions & Sitting Dates
            </h2>
            {houseSessions.length > 0 ? (
              <SessionTimeline sessions={houseSessions} />
            ) : (
              <CoverageNotice
                scopeLabel={`${lockHouse} records`}
                hasArchiveData={hasArchiveData}
              />
            )}
          </section>

          {results.debates.length > 0 && (
            <section className="space-y-4 border-t border-[#DDD2BF] pt-8">
              <h2 className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
                {lockHouse} Debates ({results.debates.length})
              </h2>
              <DebateRecordList items={results.debates} />
            </section>
          )}

          {results.questions.length > 0 && (
            <section className="space-y-4 border-t border-[#DDD2BF] pt-8">
              <h2 className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
                {lockHouse} Questions & Answers ({results.questions.length})
              </h2>
              <QuestionArchiveTable items={results.questions} />
            </section>
          )}

          {results.documents.length > 0 && (
            <section className="space-y-4 border-t border-[#DDD2BF] pt-8">
              <h2 className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
                {lockHouse} Official Documents ({results.documents.length})
              </h2>
              <DocumentLibraryList items={results.documents} />
            </section>
          )}
        </div>
      )}

      {/* Official Portals footer strip */}
      <section className="border-t border-[#DDD2BF] pt-8">
        <h2 className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Official {lockHouse ?? 'Parliamentary'} Source Portals
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {portals.map((p) => (
            <a
              key={p.url}
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-4 transition-colors hover:border-[#1A365D]/40 hover:bg-[#F3EDE2]/60"
            >
              <div className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
                {p.house}
              </div>
              <div className="mt-1 font-medium text-[#1A365D]">{p.name} ↗</div>
              <p className="mt-1 text-[0.8rem] text-[#594E43]">{p.purpose}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
