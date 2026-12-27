import type {
  BillActivity,
  DailyBriefingReport,
  DocumentType,
  House,
  HouseFilter,
  KeyDevelopment,
  ParliamentaryDiscussion,
  ParliamentaryQuestion,
  ReportStatus,
  SittingStatus,
  SourceDocument,
  UpcomingBusiness,
} from '../data/briefingSchema';
import type {BriefingMap} from './briefingStore';

export type RecordClassification =
  | 'Debate synopsis'
  | 'Uncorrected debate'
  | 'Corrected / edited debate'
  | 'Other parliamentary record';

export interface ArchiveDocument {
  id: string;
  source: SourceDocument;
  briefingDate: string;
  sessionName: string;
  publicationStatus: ReportStatus;
  linkedCount: number;
}

export interface ArchiveDebate {
  id: string;
  kind: 'discussion' | 'source_record';
  title: string;
  house: House | 'Both Houses' | 'Secondary';
  date: string;
  sessionName: string;
  subjects: string[];
  participants: string[];
  classification: RecordClassification;
  summary: string;
  documentedPositions?: string;
  governmentResponse?: string;
  unresolved?: string;
  documentUrl: string;
  publicationStatus: ReportStatus;
  retrievedAt: string;
  sources: SourceDocument[];
  discussion?: ParliamentaryDiscussion;
}

export interface ArchiveQuestion {
  id: string;
  question: ParliamentaryQuestion;
  sessionName: string;
  publicationStatus: ReportStatus;
  sources: SourceDocument[];
}

export interface ArchiveBill {
  id: string;
  bill: BillActivity;
  date: string;
  sessionName: string;
  publicationStatus: ReportStatus;
  sources: SourceDocument[];
}

export interface ArchiveDevelopment {
  id: string;
  dev: KeyDevelopment;
  sessionName: string;
  publicationStatus: ReportStatus;
  sources: SourceDocument[];
}

export interface ArchiveScheduledItem {
  id: string;
  item: UpcomingBusiness;
  briefingDate: string;
  sessionName: string;
}

export interface SessionSummary {
  sessionName: string;
  houses: House[];
  sittings: Array<{
    date: string;
    house: House;
    sittingStatus: SittingStatus;
    publicationStatus: ReportStatus;
    documentCount: number;
    questionCount: number;
    debateCount: number;
    billCount: number;
    isScheduledOnly: boolean;
  }>;
  totalDocuments: number;
}

export interface ParliamentArchive {
  reports: DailyBriefingReport[];
  documents: ArchiveDocument[];
  debates: ArchiveDebate[];
  questions: ArchiveQuestion[];
  bills: ArchiveBill[];
  developments: ArchiveDevelopment[];
  scheduled: ArchiveScheduledItem[];
  sessions: SessionSummary[];
  facets: {
    sessions: string[];
    ministries: string[];
    members: string[];
    documentTypes: DocumentType[];
  };
}

export interface ArchiveFilters {
  query: string;
  house: HouseFilter;
  session: string;
  dateFrom: string;
  dateTo: string;
  documentType: DocumentType | 'All';
  questionType: 'All' | 'Starred' | 'Unstarred';
  classification: RecordClassification | 'All';
  ministry: string;
  member: string;
}

export const DEFAULT_FILTERS: ArchiveFilters = {
  query: '',
  house: 'All',
  session: 'All',
  dateFrom: '',
  dateTo: '',
  documentType: 'All',
  questionType: 'All',
  classification: 'All',
  ministry: 'All',
  member: 'All',
};

function classifySource(src: SourceDocument): RecordClassification {
  if (src.documentType === 'Uncorrected Debate' || src.isUncorrectedRecord) {
    return 'Uncorrected debate';
  }
  if (src.documentType === 'Edited Debate') {
    return 'Corrected / edited debate';
  }
  if (src.documentType === 'Official Synopsis') {
    return 'Debate synopsis';
  }
  return 'Other parliamentary record';
}

function classifyDiscussion(sources: SourceDocument[]): RecordClassification {
  if (sources.some((s) => s.documentType === 'Edited Debate')) return 'Corrected / edited debate';
  if (sources.some((s) => s.documentType === 'Uncorrected Debate' || s.isUncorrectedRecord)) {
    return 'Uncorrected debate';
  }
  if (sources.some((s) => s.documentType === 'Official Synopsis')) return 'Debate synopsis';
  return 'Other parliamentary record';
}

function resolveSources(ids: string[], all: SourceDocument[]): SourceDocument[] {
  return ids
    .map((id) => all.find((s) => s.id === id))
    .filter((s): s is SourceDocument => Boolean(s));
}

/**
 * Single derived archive view built strictly from stored DailyBriefingReport
 * records. Never duplicates underlying data and never fabricates records.
 */
export function buildParliamentArchive(map: BriefingMap): ParliamentArchive {
  const reports = Object.values(map).sort((a, b) => b.date.localeCompare(a.date));

  const documents: ArchiveDocument[] = [];
  const debates: ArchiveDebate[] = [];
  const questions: ArchiveQuestion[] = [];
  const bills: ArchiveBill[] = [];
  const developments: ArchiveDevelopment[] = [];
  const scheduled: ArchiveScheduledItem[] = [];

  const sessionMap = new Map<string, SessionSummary>();
  const ministrySet = new Set<string>();
  const memberSet = new Set<string>();
  const docTypeSet = new Set<DocumentType>();

  for (const report of reports) {
    const sessionLabel = report.sessionName.trim() || 'Unspecified Session';

    // Track per-source link count
    const refCounts = new Map<string, number>();
    const bump = (ids: string[]) => {
      for (const id of ids) refCounts.set(id, (refCounts.get(id) ?? 0) + 1);
    };

    for (const dev of report.keyDevelopments) {
      bump(dev.sourceIds);
      dev.participants.forEach((p) => p.trim() && memberSet.add(p.trim()));
      developments.push({
        id: `${report.date}:${dev.id}`,
        dev,
        sessionName: sessionLabel,
        publicationStatus: report.publicationStatus,
        sources: resolveSources(dev.sourceIds, report.sources),
      });
    }

    for (const disc of report.discussions) {
      bump(disc.sourceIds);
      disc.participants.forEach((p) => p.trim() && memberSet.add(p.trim()));
      const linked = resolveSources(disc.sourceIds, report.sources);
      debates.push({
        id: `${report.date}:${disc.id}`,
        kind: 'discussion',
        title: disc.topic,
        house: disc.house,
        date: report.date,
        sessionName: sessionLabel,
        subjects: [disc.topic],
        participants: disc.participants,
        classification: classifyDiscussion(linked),
        summary: disc.whatWasDiscussed,
        documentedPositions: disc.documentedPositions,
        governmentResponse: disc.governmentResponse,
        unresolved: disc.unresolved,
        documentUrl: linked[0]?.documentUrl ?? '',
        publicationStatus: report.publicationStatus,
        retrievedAt: linked[0]?.retrievedAt ?? report.lastUpdatedAt,
        sources: linked,
        discussion: disc,
      });
    }

    for (const q of report.questions) {
      bump(q.sourceIds);
      if (q.ministry.trim()) ministrySet.add(q.ministry.trim());
      if (q.askedBy.trim() && !q.askedBy.startsWith('Unverified')) memberSet.add(q.askedBy.trim());
      questions.push({
        id: `${report.date}:${q.id}`,
        question: q,
        sessionName: sessionLabel,
        publicationStatus: report.publicationStatus,
        sources: resolveSources(q.sourceIds, report.sources),
      });
    }

    for (const b of report.bills) {
      bump(b.sourceIds);
      if (b.ministryOrMember.trim().startsWith('Ministry of')) {
        ministrySet.add(b.ministryOrMember.trim());
      }
      bills.push({
        id: `${report.date}:${b.id}`,
        bill: b,
        date: report.date,
        sessionName: sessionLabel,
        publicationStatus: report.publicationStatus,
        sources: resolveSources(b.sourceIds, report.sources),
      });
    }

    for (const src of report.sources) {
      docTypeSet.add(src.documentType);
      documents.push({
        id: `${report.date}:${src.id}`,
        source: src,
        briefingDate: report.date,
        sessionName: sessionLabel,
        publicationStatus: report.publicationStatus,
        linkedCount: refCounts.get(src.id) ?? 0,
      });

      // Expose debate/synopsis source documents directly when no extracted discussion links them
      if (
        src.documentType === 'Uncorrected Debate' ||
        src.documentType === 'Edited Debate' ||
        src.documentType === 'Official Synopsis'
      ) {
        debates.push({
          id: `${report.date}:src:${src.id}`,
          kind: 'source_record',
          title: src.title,
          house: src.house,
          date: src.parliamentaryDate || report.date,
          sessionName: sessionLabel,
          subjects: [],
          participants: [],
          classification: classifySource(src),
          summary: src.rawText ? src.rawText.slice(0, 260) : 'Metadata record — open official source to read full text.',
          documentUrl: src.documentUrl,
          publicationStatus: report.publicationStatus,
          retrievedAt: src.retrievedAt,
          sources: [src],
        });
      }
    }

    for (const up of report.upcomingBusiness) {
      scheduled.push({
        id: `${report.date}:${up.id}`,
        item: up,
        briefingDate: report.date,
        sessionName: sessionLabel,
      });
    }

    // Build chronological session summary
    let entry = sessionMap.get(sessionLabel);
    if (!entry) {
      entry = {
        sessionName: sessionLabel,
        houses: [],
        sittings: [],
        totalDocuments: 0,
      };
      sessionMap.set(sessionLabel, entry);
    }

    for (const house of ['Lok Sabha', 'Rajya Sabha'] as House[]) {
      const houseInfo = report.houses[house];
      const docCount = report.sources.filter(
        (s) => s.house === house || s.house === 'Both Houses',
      ).length;
      const qCount = report.questions.filter((q) => q.house === house).length;
      const dCount = report.discussions.filter((d) => d.house === house).length;
      const bCount = report.bills.filter((b) => b.house === house).length;

      if (docCount > 0 || qCount > 0 || dCount > 0 || bCount > 0 || houseInfo.sittingStatus !== 'unknown') {
        if (!entry.houses.includes(house)) entry.houses.push(house);
        entry.sittings.push({
          date: report.date,
          house,
          sittingStatus: houseInfo.sittingStatus,
          publicationStatus: report.publicationStatus,
          documentCount: docCount,
          questionCount: qCount,
          debateCount: dCount,
          billCount: bCount,
          isScheduledOnly: false,
        });
      }
    }
    entry.totalDocuments += report.sources.length;
  }

  const sessions = Array.from(sessionMap.values()).map((s) => ({
    ...s,
    sittings: s.sittings.sort((a, b) => b.date.localeCompare(a.date)),
  }));

  return {
    reports,
    documents,
    debates,
    questions,
    bills,
    developments,
    scheduled,
    sessions,
    facets: {
      sessions: sessions.map((s) => s.sessionName),
      ministries: Array.from(ministrySet).sort(),
      members: Array.from(memberSet).sort(),
      documentTypes: Array.from(docTypeSet).sort(),
    },
  };
}

function inDateRange(date: string, from: string, to: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

function matchesQuery(q: string, fields: (string | string[] | undefined)[]): boolean {
  if (!q) return true;
  return fields.some((f) => {
    if (!f) return false;
    if (Array.isArray(f)) return f.some((item) => item.toLowerCase().includes(q));
    return f.toLowerCase().includes(q);
  });
}

function matchesHouse(
  recordHouse: House | 'Both Houses' | 'Secondary',
  filterHouse: HouseFilter,
): boolean {
  if (filterHouse === 'All') return true;
  return recordHouse === filterHouse || recordHouse === 'Both Houses';
}

export interface SearchResults {
  debates: ArchiveDebate[];
  questions: ArchiveQuestion[];
  documents: ArchiveDocument[];
  bills: ArchiveBill[];
  developments: ArchiveDevelopment[];
  total: number;
}

export function searchParliamentArchive(
  archive: ParliamentArchive,
  filters: ArchiveFilters,
): SearchResults {
  const q = filters.query.trim().toLowerCase();

  const debates = archive.debates.filter(
    (d) =>
      matchesHouse(d.house, filters.house) &&
      (filters.session === 'All' || d.sessionName === filters.session) &&
      (filters.classification === 'All' || d.classification === filters.classification) &&
      (filters.member === 'All' || d.participants.includes(filters.member)) &&
      inDateRange(d.date, filters.dateFrom, filters.dateTo) &&
      matchesQuery(q, [
        d.title,
        d.summary,
        d.subjects,
        d.participants,
        d.governmentResponse,
        d.sessionName,
      ]),
  );

  const questions = archive.questions.filter(
    (item) =>
      matchesHouse(item.question.house, filters.house) &&
      (filters.session === 'All' || item.sessionName === filters.session) &&
      (filters.questionType === 'All' || item.question.questionType === filters.questionType) &&
      (filters.ministry === 'All' || item.question.ministry === filters.ministry) &&
      (filters.member === 'All' || item.question.askedBy === filters.member) &&
      inDateRange(item.question.date, filters.dateFrom, filters.dateTo) &&
      matchesQuery(q, [
        item.question.questionNumber,
        item.question.questionText,
        item.question.ministerialAnswer,
        item.question.askedBy,
        item.question.ministry,
        item.sessionName,
      ]),
  );

  const documents = archive.documents.filter(
    (doc) =>
      matchesHouse(doc.source.house, filters.house) &&
      (filters.session === 'All' || doc.sessionName === filters.session) &&
      (filters.documentType === 'All' || doc.source.documentType === filters.documentType) &&
      inDateRange(doc.source.parliamentaryDate || doc.briefingDate, filters.dateFrom, filters.dateTo) &&
      matchesQuery(q, [
        doc.source.title,
        doc.source.institution,
        doc.source.documentType,
        doc.sessionName,
        doc.source.rawText?.slice(0, 1000),
      ]),
  );

  const bills = archive.bills.filter(
    (b) =>
      matchesHouse(b.bill.house, filters.house) &&
      (filters.session === 'All' || b.sessionName === filters.session) &&
      (filters.ministry === 'All' || b.bill.ministryOrMember.includes(filters.ministry)) &&
      inDateRange(b.date, filters.dateFrom, filters.dateTo) &&
      matchesQuery(q, [b.bill.billName, b.bill.dateActivity, b.bill.ministryOrMember, b.bill.stage]),
  );

  const developments = archive.developments.filter(
    (item) =>
      matchesHouse(item.dev.house, filters.house) &&
      (filters.session === 'All' || item.sessionName === filters.session) &&
      (filters.member === 'All' || item.dev.participants.includes(filters.member)) &&
      inDateRange(item.dev.date, filters.dateFrom, filters.dateTo) &&
      matchesQuery(q, [
        item.dev.headline,
        item.dev.whatHappened,
        item.dev.participants,
        item.sessionName,
      ]),
  );

  return {
    debates,
    questions,
    documents,
    bills,
    developments,
    total: debates.length + questions.length + documents.length + bills.length + developments.length,
  };
}
