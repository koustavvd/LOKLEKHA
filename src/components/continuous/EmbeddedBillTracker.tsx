import {useEffect, useMemo, useState} from 'react';
import {
  BILL_CATEGORIES,
  type BillCategory,
  LEGISLATIVE_STATUSES,
  type LegislativeStatus,
  OFFICIAL_BILL_SOURCES,
  STATUS_TONES,
} from '../../data/billSchema';
import type {HouseFilter} from '../../data/briefingSchema';
import {
  type BillFilters,
  DEFAULT_BILL_FILTERS,
  filterAndSortBills,
  getBillFacets,
  loadBills,
} from '../../lib/billStore';
import {Link} from '../../lib/router';
import {BillDetailPage} from '../../pages/BillDetailPage';
import {VerificationBadge} from '../briefing/StatusBadge';
import {SectionReveal} from './SectionReveal';

/** SECTION 06 — BILL TRACKER (With in-page Bill Detail drawer so users never leave '/') */
export function EmbeddedBillTracker() {
  const [billMap, setBillMap] = useState(() => loadBills());
  const [filters, setFilters] = useState<BillFilters>(DEFAULT_BILL_FILTERS);
  const [activeBillId, setActiveBillId] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setBillMap(loadBills());
    window.addEventListener('loklekha:bills-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('loklekha:bills-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    if (!activeBillId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveBillId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeBillId]);

  const allBills = useMemo(() => Object.values(billMap), [billMap]);
  const facets = useMemo(() => getBillFacets(allBills), [allBills]);
  const filteredBills = useMemo(() => filterAndSortBills(allBills, filters), [allBills, filters]);

  return (
    <section
      id="section-bills"
      aria-labelledby="embedded-bills-heading"
      className="bg-[#FBF8F3] text-[#1D1814]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-24">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD2BF] pb-7">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#8F641B] uppercase">
                06 · Bill Tracker
              </p>
              <h2
                id="embedded-bills-heading"
                className="mt-2 font-serif text-[clamp(2.2rem,4.4vw,3.5rem)] font-medium leading-[1.06]"
              >
                Track India’s Laws
              </h2>
              <p className="mt-2.5 max-w-[64ch] text-[0.96rem] leading-[1.66] text-[#594E43]">
                Follow legislation from introduction and committee examination to passage,
                Presidential assent, and Gazette notification. Bills remain distinct from enacted
                Acts until verified.
              </p>
            </div>
            <Link
              to="/bills/review"
              className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.62rem] font-medium uppercase tracking-[0.1em] text-[#1A365D]"
            >
              Bill Review Console →
            </Link>
          </div>
        </SectionReveal>

        {/* Compact 4x2 search & filter panel */}
        <div className="mt-7 space-y-3 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-4 sm:p-5">
          <input
            type="search"
            aria-label="Search bills"
            value={filters.query}
            onChange={(e) => setFilters((p) => ({...p, query: e.target.value}))}
            placeholder="Search bill name, number, ministry, introducing member, session, year…"
            className="w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3.5 py-2.5 text-[0.9rem]"
          />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Bill House filter"
              value={filters.house}
              onChange={(e) => setFilters((p) => ({...p, house: e.target.value as HouseFilter}))}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Houses</option>
              <option value="Lok Sabha">Lok Sabha</option>
              <option value="Rajya Sabha">Rajya Sabha</option>
            </select>
            <select
              aria-label="Bill category filter"
              value={filters.category}
              onChange={(e) =>
                setFilters((p) => ({...p, category: e.target.value as BillCategory | 'All'}))
              }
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
              aria-label="Bill status filter"
              value={filters.status}
              onChange={(e) =>
                setFilters((p) => ({...p, status: e.target.value as LegislativeStatus | 'All'}))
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
              aria-label="Bill year filter"
              value={filters.year}
              onChange={(e) => setFilters((p) => ({...p, year: e.target.value}))}
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2.5 py-2 text-[0.82rem]"
            >
              <option value="All">All Years ({facets.years.length})</option>
              {facets.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Results */}
        <div className="mt-6">
          <div className="mb-3 font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[#594E43]">
            {filteredBills.length} {filteredBills.length === 1 ? 'bill' : 'bills'} found
          </div>

          {filteredBills.length === 0 ? (
            <div className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/60 p-6">
              <p className="text-[0.92rem] leading-[1.65] text-[#594E43]">
                No verified bills are stored yet. LokLekha never invents legislative records. Add
                source-verified bills inside the Bill Review Console to inspect full legislative
                journeys right inside this page.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
              {filteredBills.map((bill) => (
                <article key={bill.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[0.62rem] uppercase text-[#1A365D]">
                        {bill.introducingHouse}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 font-mono text-[0.58rem] uppercase ${STATUS_TONES[bill.currentStatus]}`}
                      >
                        {bill.currentStatus}
                      </span>
                      <VerificationBadge status={bill.verificationStatus} />
                    </div>
                    <h3 className="mt-1.5 font-serif text-[1.45rem] font-medium text-[#1D1814]">
                      {bill.officialTitle}
                    </h3>
                    {bill.plainSummary && (
                      <p className="mt-1 max-w-[65ch] text-[0.88rem] text-[#594E43]">
                        {bill.plainSummary}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveBillId(bill.id)}
                    className="shrink-0 rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.64rem] uppercase tracking-[0.1em] text-[#FBF8F3] hover:bg-[#152B4A]"
                  >
                    Inspect Bill →
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Constitutional Bill Category Strip */}
        <div className="mt-10 grid gap-px border border-[#DDD2BF] bg-[#DDD2BF] sm:grid-cols-2 lg:grid-cols-4">
          {BILL_CATEGORIES.slice(0, 4).map((c) => (
            <button
              key={c.category}
              type="button"
              onClick={() => setFilters((p) => ({...p, category: c.category}))}
              className="bg-[#FBF8F3] p-4 text-left transition-colors hover:bg-[#F3EDE2]/80"
            >
              <div className="font-serif text-[1.18rem] font-medium text-[#1D1814]">{c.category}</div>
              <p className="mt-1.5 line-clamp-3 text-[0.78rem] leading-[1.5] text-[#594E43]">
                {c.procedureNote}
              </p>
            </button>
          ))}
        </div>

        {/* Primary source links */}
        <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[0.64rem] text-[#1A365D]">
          {OFFICIAL_BILL_SOURCES.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              {s.name} ↗
            </a>
          ))}
        </div>
      </div>

      {/* In-page Bill Detail Modal Drawer (keeps user inside continuous website) */}
      {activeBillId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bill legislative record"
          className="fixed inset-0 z-[70] flex justify-end bg-[#0F0B08]/65 backdrop-blur-sm"
          onClick={() => setActiveBillId(null)}
        >
          <div
            className="h-full w-full max-w-[960px] overflow-y-auto bg-[#FBF8F3] px-6 py-8 shadow-2xl md:px-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveBillId(null)}
                className="rounded-sm border border-[#DDD2BF] px-3 py-1.5 font-mono text-[0.64rem] uppercase text-[#1D1814]"
              >
                Close ✕
              </button>
            </div>
            <BillDetailPage billId={activeBillId} />
          </div>
        </div>
      )}
    </section>
  );
}
