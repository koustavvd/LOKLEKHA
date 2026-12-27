import {useEffect, useMemo, useState} from 'react';
import {
  BILL_CATEGORIES,
  type BillCategory,
  LEGISLATIVE_STATUSES,
  type LegislativeStatus,
  OFFICIAL_BILL_SOURCES,
  STATUS_TONES,
} from '../data/billSchema';
import type {HouseFilter} from '../data/briefingSchema';
import {
  type BillFilters,
  DEFAULT_BILL_FILTERS,
  filterAndSortBills,
  getBillFacets,
  loadBills,
} from '../lib/billStore';
import {loadBriefings} from '../lib/briefingStore';
import {buildParliamentArchive} from '../lib/parliamentArchive';
import {Link} from '../lib/router';
import {VerificationBadge} from '../components/briefing/StatusBadge';
import {PageHeader} from '../components/platform/PageHeader';
import {findPrimarySection} from '../data/navigation';
import {SectionSubnav} from '../components/platform/SectionSubnav';

const PAGE_SIZE = 20;

export function BillTrackerPage({insideParliament = false}: {insideParliament?: boolean}) {
  const [billMap, setBillMap] = useState(() => loadBills());
  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [filters, setFilters] = useState<BillFilters>(DEFAULT_BILL_FILTERS);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    const refreshBills = () => setBillMap(loadBills());
    const refreshBriefings = () => setBriefings(loadBriefings());
    window.addEventListener('loklekha:bills-updated', refreshBills);
    window.addEventListener('loklekha:briefings-updated', refreshBriefings);
    window.addEventListener('storage', () => {
      refreshBills();
      refreshBriefings();
    });
    return () => {
      window.removeEventListener('loklekha:bills-updated', refreshBills);
      window.removeEventListener('loklekha:briefings-updated', refreshBriefings);
    };
  }, []);

  const allBills = useMemo(() => Object.values(billMap), [billMap]);
  const facets = useMemo(() => getBillFacets(allBills), [allBills]);
  const filteredBills = useMemo(
    () => filterAndSortBills(allBills, filters),
    [allBills, filters],
  );
  const briefingBillMentions = useMemo(
    () => buildParliamentArchive(briefings).bills,
    [briefings],
  );

  const parliamentSection = findPrimarySection('/parliament');

  const updateFilters = (patch: Partial<BillFilters>) => {
    setFilters((prev) => ({...prev, ...patch}));
    setVisibleLimit(PAGE_SIZE);
  };

  const hasActiveFilter =
    filters.query.trim() !== '' ||
    filters.house !== 'All' ||
    filters.category !== 'All' ||
    filters.year !== 'All' ||
    filters.ministry !== 'All' ||
    filters.status !== 'All' ||
    filters.session !== 'All' ||
    filters.origin !== 'All';

  return (
    <div className="space-y-12">
      <div>
        <PageHeader
          breadcrumbs={
            insideParliament
              ? [
                  {label: 'Today', to: '/today'},
                  {label: 'Parliament', to: '/parliament'},
                  {label: 'Bills'},
                ]
              : [{label: 'Today', to: '/today'}, {label: 'Bill Tracker'}]
          }
          eyebrow="Bill Tracker · Legislative Record"
          title="Track India’s Laws"
          description="Follow legislation from its introduction in Parliament to its final outcome."
          accent="#1A365D"
          meta={
            allBills.length > 0
              ? `${allBills.length} Verified/Draft Bill Record(s)`
              : '0 Bills Loaded Yet'
          }
        />

        {insideParliament && parliamentSection && <SectionSubnav section={parliamentSection} />}

        {/* Quick action bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.86rem] text-[#594E43]">
            Bills remain legally distinct from enacted Acts until Presidential assent and Gazette
            notification are verified.
          </p>
          <Link
            to="/bills/review"
            className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.64rem] font-medium uppercase tracking-[0.1em] text-[#1A365D] hover:border-[#1A365D]/40"
          >
            Bill Review Console →
          </Link>
        </div>

        {/* Search & Filters */}
        <section
          aria-label="Search and filter bills"
          className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/70 p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="bill-search-input">
              Search bills
            </label>
            <input
              id="bill-search-input"
              type="search"
              value={filters.query}
              onChange={(e) => updateFilters({query: e.target.value})}
              placeholder="Search bill name, number, keyword, ministry, introducing member, session, year…"
              className="flex-1 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3.5 py-2.5 text-[0.92rem] text-[#1D1814] placeholder:text-[#6F6254] focus:border-[#1A365D] focus:outline-none"
            />
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setFilters(DEFAULT_BILL_FILTERS);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className="shrink-0 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-4 py-2 font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#594E43] hover:text-[#1D1814]"
              >
                Clear Filters
              </button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Filter by House"
              value={filters.house}
              onChange={(e) => updateFilters({house: e.target.value as HouseFilter})}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Houses</option>
              <option value="Lok Sabha">Lok Sabha</option>
              <option value="Rajya Sabha">Rajya Sabha</option>
            </select>

            <select
              aria-label="Filter by bill category"
              value={filters.category}
              onChange={(e) => updateFilters({category: e.target.value as BillCategory | 'All'})}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Categories</option>
              {BILL_CATEGORIES.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by legislative status"
              value={filters.status}
              onChange={(e) =>
                updateFilters({status: e.target.value as LegislativeStatus | 'All'})
              }
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Statuses</option>
              {LEGISLATIVE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by bill origin"
              value={filters.origin}
              onChange={(e) =>
                updateFilters({
                  origin: e.target.value as 'All' | 'Government' | 'Private Member',
                })
              }
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">Government & Private Member</option>
              <option value="Government">Government Bills</option>
              <option value="Private Member">Private Members’ Bills</option>
            </select>

            <select
              aria-label="Filter by year"
              value={filters.year}
              onChange={(e) => updateFilters({year: e.target.value})}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Years ({facets.years.length})</option>
              {facets.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by ministry"
              value={filters.ministry}
              onChange={(e) => updateFilters({ministry: e.target.value})}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Ministries ({facets.ministries.length})</option>
              {facets.ministries.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by parliamentary session"
              value={filters.session}
              onChange={(e) => updateFilters({session: e.target.value})}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Sessions ({facets.sessions.length})</option>
              {facets.sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort bills"
              value={filters.sort}
              onChange={(e) =>
                updateFilters({
                  sort: e.target.value as 'updated_desc' | 'introduced_desc' | 'introduced_asc',
                })
              }
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="updated_desc">Sort: Latest Verified Update</option>
              <option value="introduced_desc">Sort: Introduction Date (Newest)</option>
              <option value="introduced_asc">Sort: Introduction Date (Oldest)</option>
            </select>
          </div>
        </section>
      </div>

      {/* Results List */}
      <section aria-labelledby="bills-results-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DDD2BF] pb-3">
          <h2 id="bills-results-heading" className="font-serif text-[1.65rem] font-medium text-[#1D1814]">
            {filteredBills.length} {filteredBills.length === 1 ? 'bill' : 'bills'} found
          </h2>
          <span className="font-mono text-[0.64rem] uppercase tracking-[0.1em] text-[#6F6254]">
            Live count from stored records only
          </span>
        </div>

        {filteredBills.length === 0 ? (
          <div className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-6 sm:p-8">
            <p className="font-mono text-[0.64rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
              {allBills.length === 0 ? 'No Verified Bills Ingested Yet' : 'No Matching Bills'}
            </p>
            <h3 className="mt-2 font-serif text-[1.5rem] font-medium text-[#1D1814]">
              {allBills.length === 0
                ? 'The Bill Tracker does not display fictional legislation.'
                : 'No bills match your current filters.'}
            </h3>
            <p className="mt-2 max-w-[68ch] text-[0.9rem] leading-[1.65] text-[#594E43]">
              {allBills.length === 0
                ? 'No bills are currently loaded from the local SQLite database. Ensure the backend API server ("npm run server") is running and run "npm run sync" (or open Data Operations at /ops) to import live bills from Parliament Digital Library and PRS Bill Track.'
                : 'Clear filters or broaden your search keywords to see all stored bill records.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/bills/review"
                className="rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.1em] text-[#FBF8F3] hover:bg-[#152B4A]"
              >
                Open Bill Review Console →
              </Link>
              <a
                href="https://sansad.in/ls"
                target="_blank"
                rel="noreferrer"
                className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-4 py-2 font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#1A365D]"
              >
                Check Digital Sansad ↗
              </a>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
            {filteredBills.slice(0, visibleLimit).map((bill) => (
              <article key={bill.id} className="py-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-[#1A365D]">
                    {bill.introducingHouse}
                  </span>
                  <span className="text-[#BFB097]">·</span>
                  <span className="font-mono text-[0.62rem] uppercase text-[#594E43]">
                    {bill.category}
                  </span>
                  <span
                    className={`rounded-sm border px-2 py-0.5 font-mono text-[0.6rem] font-medium uppercase tracking-[0.06em] ${STATUS_TONES[bill.currentStatus]}`}
                  >
                    {bill.currentStatus}
                  </span>
                  <VerificationBadge status={bill.verificationStatus} />
                </div>

                <h3 className="mt-2 font-serif text-[1.6rem] font-medium leading-[1.2] text-[#1D1814]">
                  <Link
                    to={`/bills/${bill.id}`}
                    className="hover:text-[#1A365D] hover:underline hover:underline-offset-4"
                  >
                    {bill.officialTitle}
                  </Link>
                </h3>

                {bill.plainSummary && (
                  <p className="mt-2 max-w-[70ch] text-[0.92rem] leading-[1.62] text-[#594E43]">
                    {bill.plainSummary}
                  </p>
                )}

                <dl className="mt-4 grid gap-3 text-[0.82rem] text-[#594E43] sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="font-mono text-[0.58rem] uppercase text-[#6F6254]">
                      Introduced By
                    </dt>
                    <dd className="mt-0.5 text-[#1D1814]">
                      {bill.introducingMember || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.58rem] uppercase text-[#6F6254]">
                      Introduction Date
                    </dt>
                    <dd className="mt-0.5 font-mono text-[0.76rem] text-[#1D1814]">
                      {bill.introductionDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.58rem] uppercase text-[#6F6254]">Ministry</dt>
                    <dd className="mt-0.5 text-[#1D1814]">{bill.ministry || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.58rem] uppercase text-[#6F6254]">
                      Last Updated
                    </dt>
                    <dd className="mt-0.5 font-mono text-[0.74rem] text-[#594E43]">
                      {new Date(bill.lastUpdatedAt).toLocaleDateString('en-IN')}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4">
                  <Link
                    to={`/bills/${bill.id}`}
                    className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[#1A365D] hover:underline hover:underline-offset-4"
                  >
                    Open Full Legislative Record →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {filteredBills.length > visibleLimit && (
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
            className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-4 py-2 font-mono text-[0.68rem] uppercase text-[#1A365D]"
          >
            Load more ({filteredBills.length - visibleLimit} remaining)
          </button>
        )}
      </section>

      {/* Auto-linked mentions from Daily Parliament Briefing */}
      {briefingBillMentions.length > 0 && (
        <section className="border-t border-[#DDD2BF] pt-10">
          <h2 className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
            Bill Mentions in Daily Parliament Briefings ({briefingBillMentions.length})
          </h2>
          <ul className="mt-4 divide-y divide-[#EAE1D2] border-y border-[#EAE1D2]">
            {briefingBillMentions.map((m) => (
              <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-medium text-[#1D1814]">{m.bill.billName}</span>
                  <span className="ml-2 font-mono text-[0.64rem] text-[#6F6254]">
                    {m.bill.house} · {m.bill.stage} · {m.date}
                  </span>
                </div>
                <Link
                  to={`/today/parliament?date=${m.date}`}
                  className="font-mono text-[0.64rem] text-[#22543D] underline underline-offset-4"
                >
                  Daily Briefing →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Official Classifications & Constitutional Procedures */}
      <section aria-labelledby="categories-heading" className="border-t border-[#DDD2BF] pt-10">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Official Classifications
        </p>
        <h2 id="categories-heading" className="mt-1.5 font-serif text-[1.85rem] font-medium text-[#1D1814]">
          Bill Categories & Constitutional Procedures
        </h2>
        <p className="mt-2 max-w-[68ch] text-[0.9rem] text-[#594E43]">
          Different bill categories follow distinct constitutional paths. Never assume every bill
          moves through both Houses identically.
        </p>
        <div className="mt-6 grid gap-px border border-[#DDD2BF] bg-[#DDD2BF] md:grid-cols-2">
          {BILL_CATEGORIES.map((c) => (
            <button
              key={c.category}
              type="button"
              onClick={() => updateFilters({category: c.category})}
              className="bg-[#FBF8F3] p-5 text-left transition-colors hover:bg-[#F3EDE2]/80"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-[1.28rem] font-medium text-[#1D1814]">
                  {c.category}
                </h3>
                <span className="font-mono text-[0.6rem] uppercase text-[#1A365D]">Filter →</span>
              </div>
              <p className="mt-2 text-[0.84rem] leading-[1.58] text-[#594E43]">{c.procedureNote}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Official Sources */}
      <section aria-labelledby="bill-sources-heading" className="border-t border-[#DDD2BF] pt-10">
        <h2 id="bill-sources-heading" className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Primary Legislative Sources & Secondary Reference
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OFFICIAL_BILL_SOURCES.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-4 transition-colors hover:border-[#1A365D]/40 hover:bg-[#F3EDE2]/60"
            >
              <div className="font-mono text-[0.58rem] uppercase tracking-[0.1em] text-[#6F6254]">
                {s.type}
              </div>
              <div className="mt-1 font-medium text-[#1A365D]">{s.name} ↗</div>
              <p className="mt-1 text-[0.8rem] text-[#594E43]">{s.scope}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
