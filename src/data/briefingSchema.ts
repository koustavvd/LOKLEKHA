export type House = 'Lok Sabha' | 'Rajya Sabha';
export type HouseFilter = 'All' | House;

/** Exact six publication states required for every Daily Parliament Briefing. */
export type ReportStatus =
  | 'not_available'
  | 'collecting_documents'
  | 'draft_generated'
  | 'awaiting_verification'
  | 'published'
  | 'updated_with_documents';

export type VerificationStatus = 'unverified' | 'verified' | 'flagged';

export type DocumentType =
  | 'List of Business'
  | 'Bulletin'
  | 'Official Synopsis'
  | 'Uncorrected Debate'
  | 'Edited Debate'
  | 'Questions & Answers'
  | 'Bill Text'
  | 'Committee Report'
  | 'Press Release'
  | 'Secondary Research'
  | 'Other';

export type SittingStatus =
  | 'sitting'
  | 'non_sitting'
  | 'adjourned'
  | 'recess'
  | 'unknown';

export type BillStage =
  | 'Draft / Circulated'
  | 'Introduced'
  | 'Referred to Committee'
  | 'Committee Report Presented'
  | 'Under Consideration'
  | 'Passed by Lok Sabha'
  | 'Passed by Rajya Sabha'
  | 'Passed by Both Houses'
  | 'President Assent'
  | 'Notified in Gazette'
  | 'Withdrawn / Lapsed';

export interface SourceVersion {
  version: number;
  sha256: string;
  recordedAt: string;
  documentUrl: string;
  note: string;
  rawTextExcerpt?: string;
}

export interface SourceDocument {
  id: string;
  title: string;
  institution: string;
  house: House | 'Both Houses' | 'Secondary';
  documentType: DocumentType;
  documentUrl: string;
  parliamentaryDate: string;
  publicationDate: string | null;
  retrievedAt: string;
  currentVersion: number;
  sha256: string;
  verificationStatus: VerificationStatus;
  rawText?: string;
  isUncorrectedRecord: boolean;
  versions: SourceVersion[];
}

export interface KeyDevelopment {
  id: string;
  house: House;
  date: string;
  headline: string;
  whatHappened: string;
  participants: string[];
  whyItMatters: string;
  sourceIds: string[];
  sourceExcerpt?: string;
  verificationStatus: VerificationStatus;
  aiAssisted: boolean;
}

export interface ParliamentaryDiscussion {
  id: string;
  house: House;
  topic: string;
  whatWasDiscussed: string;
  documentedPositions: string;
  participants: string[];
  governmentResponse: string;
  unresolved: string;
  sourceIds: string[];
  sourceExcerpt?: string;
  verificationStatus: VerificationStatus;
  aiAssisted: boolean;
}

export interface ParliamentaryQuestion {
  id: string;
  house: House;
  date: string;
  questionNumber: string;
  questionType: 'Starred' | 'Unstarred';
  askedBy: string;
  ministry: string;
  questionText: string;
  ministerialAnswer: string;
  sourceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface BillActivity {
  id: string;
  billName: string;
  house: House;
  stage: BillStage;
  dateActivity: string;
  ministryOrMember: string;
  documentUrl: string;
  historyUrl?: string;
  sourceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface CitizenImplication {
  id: string;
  title: string;
  underlyingFact: string;
  potentialImpact: string;
  consequenceType: 'Confirmed consequence' | 'Possible future effect';
  sourceIds: string[];
  verificationStatus: VerificationStatus;
  aiAssisted: boolean;
}

export interface UpcomingBusiness {
  id: string;
  house: House;
  scheduledDate: string;
  title: string;
  category: 'Discussion' | 'Question' | 'Legislation' | 'Other Business';
  publishedAt: string;
  isRevised: boolean;
  documentUrl: string;
  sourceIds: string[];
}

export interface HouseBriefing {
  house: House;
  sittingStatus: SittingStatus;
  sessionNote: string;
  businessSummary: string;
  documentsPublished: number;
  statusNote: string;
}

export interface RevisionEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  statusAfter: ReportStatus;
}

export interface DailyBriefingReport {
  date: string; // YYYY-MM-DD
  sessionName: string;
  summary: string;
  publicationStatus: ReportStatus;
  verificationStatus: VerificationStatus;
  lastUpdatedAt: string;
  reviewedBy: string | null;
  publishedAt: string | null;
  houses: {
    'Lok Sabha': HouseBriefing;
    'Rajya Sabha': HouseBriefing;
  };
  keyDevelopments: KeyDevelopment[];
  discussions: ParliamentaryDiscussion[];
  questions: ParliamentaryQuestion[];
  bills: BillActivity[];
  citizenImplications: CitizenImplication[];
  upcomingBusiness: UpcomingBusiness[];
  sources: SourceDocument[];
  revisions: RevisionEntry[];
  reviewNotes: string[];
}

export const REPORT_STATUS_META: Record<
  ReportStatus,
  {label: string; tone: string; description: string}
> = {
  not_available: {
    label: 'Not yet available',
    tone: 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]',
    description: 'No official parliamentary documents have been retrieved for this date yet.',
  },
  collecting_documents: {
    label: 'Documents being collected',
    tone: 'border-[#8F641B]/35 bg-[#C99A45]/12 text-[#6D4B13]',
    description: 'Source documents are being gathered and indexed; report is incomplete.',
  },
  draft_generated: {
    label: 'Draft generated',
    tone: 'border-[#B85D16]/35 bg-[#B85D16]/10 text-[#8C450E]',
    description: 'An assisted draft has been extracted from uploaded sources and awaits human review.',
  },
  awaiting_verification: {
    label: 'Awaiting verification',
    tone: 'border-[#1A365D]/35 bg-[#1A365D]/10 text-[#1A365D]',
    description: 'Draft reviewed internally; pending final fact-check and source verification.',
  },
  published: {
    label: 'Published',
    tone: 'border-[#22543D]/35 bg-[#22543D]/10 text-[#1D4733]',
    description: 'Verified by a reviewer against attached primary source documents.',
  },
  updated_with_documents: {
    label: 'Updated with additional documents',
    tone: 'border-[#22543D]/40 bg-[#22543D]/14 text-[#1D4733]',
    description: 'Previously published report updated with revised or newly published records.',
  },
};

export const OFFICIAL_PARLIAMENT_PORTALS = [
  {
    house: 'Lok Sabha' as const,
    name: 'Lok Sabha Main Portal',
    url: 'https://sansad.in/ls',
    purpose: 'Primary gateway for Lok Sabha sessions, notices, and members.',
  },
  {
    house: 'Lok Sabha' as const,
    name: 'House Business (List of Business)',
    url: 'https://sansad.in/ls/business',
    purpose: 'Daily agendas, Government & Private Members’ business, bulletins.',
  },
  {
    house: 'Lok Sabha' as const,
    name: 'Debates & Proceedings',
    url: 'https://sansad.in/ls/memberPortal/debates',
    purpose: 'Part 1 (Q&A) and Part 2 (Debates) official proceedings.',
  },
  {
    house: 'Lok Sabha' as const,
    name: 'Questions & Answers',
    url: 'https://sansad.in/ls/memberPortal/questions',
    purpose: 'Starred and Unstarred questions with ministerial replies.',
  },
  {
    house: 'Lok Sabha' as const,
    name: 'Parliament Digital Library',
    url: 'https://elibrary.sansad.in/home',
    purpose: 'Downloadable historical and session debate PDFs.',
  },
  {
    house: 'Rajya Sabha' as const,
    name: 'Rajya Sabha Main Portal',
    url: 'https://sansad.in/rs',
    purpose: 'Council of States business, debates, questions, and bills.',
  },
] as const;

export const SECONDARY_SOURCES = [
  {
    name: 'PRS Legislative Research',
    url: 'https://prsindia.org',
    purpose: 'Independent secondary research — never substituted for official records.',
  },
] as const;

export function createEmptyReport(date: string): DailyBriefingReport {
  return {
    date,
    sessionName: '',
    summary: '',
    publicationStatus: 'not_available',
    verificationStatus: 'unverified',
    lastUpdatedAt: new Date().toISOString(),
    reviewedBy: null,
    publishedAt: null,
    houses: {
      'Lok Sabha': {
        house: 'Lok Sabha',
        sittingStatus: 'unknown',
        sessionNote: '',
        businessSummary: '',
        documentsPublished: 0,
        statusNote: 'No Lok Sabha records retrieved for this date.',
      },
      'Rajya Sabha': {
        house: 'Rajya Sabha',
        sittingStatus: 'unknown',
        sessionNote: '',
        businessSummary: '',
        documentsPublished: 0,
        statusNote: 'No Rajya Sabha records retrieved for this date.',
      },
    },
    keyDevelopments: [],
    discussions: [],
    questions: [],
    bills: [],
    citizenImplications: [],
    upcomingBusiness: [],
    sources: [],
    revisions: [],
    reviewNotes: [],
  };
}
