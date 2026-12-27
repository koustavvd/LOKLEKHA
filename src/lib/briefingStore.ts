import {
  type DailyBriefingReport,
  type ReportStatus,
  createEmptyReport,
} from '../data/briefingSchema';
import {fetchBriefingsMap, saveBriefingToApi} from './apiClient';

const STORAGE_KEY = 'loklekha.daily_briefings.v1';

export type BriefingMap = Record<string, DailyBriefingReport>;

let _memoryCache: BriefingMap | null = null;
let _hydrating = false;

export function loadBriefings(): BriefingMap {
  if (_memoryCache) return _memoryCache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    _memoryCache = parsed as BriefingMap;
    return _memoryCache;
  } catch {
    return {};
  }
}

export async function hydrateBriefingsFromApi(): Promise<boolean> {
  if (_hydrating) return false;
  _hydrating = true;
  try {
    const remote = await fetchBriefingsMap();
    if (Object.keys(remote).length > 0) {
      _memoryCache = remote;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
      } catch {
        // Ignore quota limits if DB grows large — memory cache stays live
      }
      window.dispatchEvent(new CustomEvent('loklekha:briefings-updated'));
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    _hydrating = false;
  }
}

export function saveBriefings(map: BriefingMap): void {
  _memoryCache = map;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Keep memory cache live
  }
  window.dispatchEvent(new CustomEvent('loklekha:briefings-updated'));
}

export function getSortedDates(map: BriefingMap): string[] {
  return Object.keys(map).sort((a, b) => b.localeCompare(a));
}

export function getReportForDate(map: BriefingMap, date: string): DailyBriefingReport {
  return map[date] ?? createEmptyReport(date);
}

export function upsertReportWithRevision(
  map: BriefingMap,
  report: DailyBriefingReport,
  action: string,
  detail: string,
  actor = 'Reviewer',
  nextStatus?: ReportStatus,
): BriefingMap {
  const statusAfter = nextStatus ?? report.publicationStatus;
  const now = new Date().toISOString();
  const updated: DailyBriefingReport = {
    ...report,
    publicationStatus: statusAfter,
    lastUpdatedAt: now,
    revisions: [
      {
        id: `rev_${Date.now().toString(36)}`,
        timestamp: now,
        actor,
        action,
        detail,
        statusAfter,
      },
      ...report.revisions,
    ],
  };
  const next = {...map, [report.date]: updated};
  saveBriefings(next);
  void saveBriefingToApi(updated).catch(() => {});
  return next;
}

export function exportBriefingsJson(map: BriefingMap): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      reports: map,
    },
    null,
    2,
  );
}

export function parseImportedBriefings(raw: string): BriefingMap {
  const parsed = JSON.parse(raw) as {reports?: unknown};
  const candidate =
    parsed && typeof parsed === 'object' && 'reports' in parsed ? parsed.reports : parsed;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new Error('Invalid JSON structure: expected a reports object keyed by YYYY-MM-DD.');
  }
  return candidate as BriefingMap;
}
