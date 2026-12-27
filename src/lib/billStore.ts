import {
  type BillCategory,
  type BillRecord,
  type LegislativeStatus,
} from '../data/billSchema';
import type {HouseFilter} from '../data/briefingSchema';
import {fetchBillsList, saveBillToApi} from './apiClient';
import {type BriefingMap, loadBriefings} from './briefingStore';

const BILL_STORAGE_KEY = 'loklekha.bills.v1';

export type BillMap = Record<string, BillRecord>;

let _billCache: BillMap | null = null;
let _hydratingBills = false;

export function loadBills(): BillMap {
  if (_billCache) return _billCache;
  try {
    const raw = window.localStorage.getItem(BILL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    _billCache = parsed as BillMap;
    return _billCache;
  } catch {
    return {};
  }
}

export async function hydrateBillsFromApi(): Promise<boolean> {
  if (_hydratingBills) return false;
  _hydratingBills = true;
  try {
    const list = await fetchBillsList();
    if (list.length > 0) {
      const next: BillMap = {};
      for (const b of list) next[b.id] = b;
      _billCache = next;
      try {
        window.localStorage.setItem(BILL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Keep memory cache live if storage quota hit
      }
      window.dispatchEvent(new CustomEvent('loklekha:bills-updated'));
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    _hydratingBills = false;
  }
}

export function saveBills(map: BillMap): void {
  _billCache = map;
  try {
    window.localStorage.setItem(BILL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Keep memory cache live
  }
  window.dispatchEvent(new CustomEvent('loklekha:bills-updated'));
  // Best-effort persist updated bills back to SQLite API
  const newest = Object.values(map).sort((a, b) => b.lastUpdatedAt.localeCompare(a.lastUpdatedAt))[0];
  if (newest) void saveBillToApi(newest).catch(() => {});
}

export function slugifyBillId(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `bill-${Date.now().toString(36)}`
  );
}

export interface BillFilters {
  query: string;
  house: HouseFilter;
  category: BillCategory | 'All';
  year: string;
  ministry: string;
  status: LegislativeStatus | 'All';
  session: string;
  origin: 'All' | 'Government' | 'Private Member';
  sort: 'updated_desc' | 'introduced_desc' | 'introduced_asc';
}

export const DEFAULT_BILL_FILTERS: BillFilters = {
  query: '',
  house: 'All',
  category: 'All',
  year: 'All',
  ministry: 'All',
  status: 'All',
  session: 'All',
  origin: 'All',
  sort: 'introduced_desc',
};

export interface BillFacets {
  years: string[];
  ministries: string[];
  sessions: string[];
}

export function getBillFacets(bills: BillRecord[]): BillFacets {
  const years = new Set<string>();
  const ministries = new Set<string>();
  const sessions = new Set<string>();
  for (const b of bills) {
    if (b.introductionYear) years.add(String(b.introductionYear));
    if (b.ministry.trim()) ministries.add(b.ministry.trim());
    if (b.sessionName.trim()) sessions.add(b.sessionName.trim());
  }
  return {
    years: Array.from(years).sort((a, b) => b.localeCompare(a)),
    ministries: Array.from(ministries).sort(),
    sessions: Array.from(sessions).sort(),
  };
}

export function filterAndSortBills(bills: BillRecord[], filters: BillFilters): BillRecord[] {
  const q = filters.query.trim().toLowerCase();

  const filtered = bills.filter((b) => {
    if (filters.house !== 'All' && b.introducingHouse !== filters.house) return false;
    if (filters.category !== 'All' && b.category !== filters.category) return false;
    if (filters.year !== 'All' && String(b.introductionYear) !== filters.year) return false;
    if (filters.ministry !== 'All' && b.ministry !== filters.ministry) return false;
    if (filters.status !== 'All' && b.currentStatus !== filters.status) return false;
    if (filters.session !== 'All' && b.sessionName !== filters.session) return false;
    if (filters.origin === 'Government' && !b.isGovernmentBill) return false;
    if (filters.origin === 'Private Member' && b.isGovernmentBill) return false;

    if (q) {
      const hay = [
        b.officialTitle,
        b.shortTitle ?? '',
        b.billNumber,
        b.ministry,
        b.introducingMember,
        b.sessionName,
        String(b.introductionYear),
        b.plainSummary,
        b.explanation.whatItIsAbout,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (filters.sort === 'introduced_desc') {
      return b.introductionDate.localeCompare(a.introductionDate);
    }
    if (filters.sort === 'introduced_asc') {
      return a.introductionDate.localeCompare(b.introductionDate);
    }
    return b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
  });
}

/**
 * Cross-links a bill record to matching discussions/activities inside the
 * existing Daily Parliament Briefing store without duplicating data.
 */
export function findBriefingMentionsForBill(
  billTitle: string,
  briefings?: BriefingMap,
): Array<{
  date: string;
  house: string;
  stage: string;
  activity: string;
  sourceUrl?: string;
}> {
  const map = briefings ?? loadBriefings();
  const needle = billTitle.trim().toLowerCase();
  if (!needle) return [];

  const matches: Array<{
    date: string;
    house: string;
    stage: string;
    activity: string;
    sourceUrl?: string;
  }> = [];

  for (const report of Object.values(map)) {
    for (const b of report.bills) {
      if (b.billName.toLowerCase().includes(needle) || needle.includes(b.billName.toLowerCase())) {
        matches.push({
          date: report.date,
          house: b.house,
          stage: b.stage,
          activity: b.dateActivity,
          sourceUrl: b.documentUrl || undefined,
        });
      }
    }
  }
  return matches.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Legal-accuracy publication guard:
 * Never allow marking a bill as Assented or Enacted (Act) without an
 * authoritative Act / Gazette document verified by a reviewer.
 */
export function validateBillForPublish(bill: BillRecord): string[] {
  const issues: string[] = [];
  if (!bill.officialTitle.trim()) issues.push('Official bill title is required.');
  if (bill.documents.length === 0) {
    issues.push('Attach at least one official bill document before publishing.');
  }
  if (
    (bill.currentStatus === 'Assented' || bill.currentStatus === 'Enacted (Act)') &&
    !bill.documents.some(
      (d) =>
        d.kind === 'Official Act / Gazette Publication' &&
        d.verificationStatus === 'verified',
    )
  ) {
    issues.push(
      'A bill cannot be published as "Assented" or "Enacted (Act)" without a verified Official Act / Gazette Publication document.',
    );
  }
  for (const ev of bill.timeline) {
    if (ev.sourceIds.length === 0) {
      issues.push(`Timeline event "${ev.stageLabel}" (${ev.date}) must cite an attached document.`);
    }
  }
  return issues;
}

export function exportBillsJson(map: BillMap): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      bills: map,
    },
    null,
    2,
  );
}

export function parseImportedBills(raw: string): BillMap {
  const parsed = JSON.parse(raw) as {bills?: unknown};
  const candidate = parsed && typeof parsed === 'object' && 'bills' in parsed ? parsed.bills : parsed;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new Error('Invalid JSON structure: expected a bills object keyed by bill id.');
  }
  return candidate as BillMap;
}
