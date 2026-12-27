import type {House, SourceDocument, VerificationStatus} from './briefingSchema';

export type BillCategory =
  | 'Government Bill'
  | 'Private Members’ Bill'
  | 'Money Bill'
  | 'Financial Bill (Category A)'
  | 'Financial Bill (Category B)'
  | 'Constitutional Amendment Bill'
  | 'Ordinance Replacing Bill'
  | 'Other Legislative Category';

export type LegislativeStatus =
  | 'Proposed'
  | 'Scheduled'
  | 'Discussed'
  | 'Referred to Committee'
  | 'Passed by Lok Sabha'
  | 'Passed by Rajya Sabha'
  | 'Passed by both Houses'
  | 'Awaiting assent'
  | 'Assented'
  | 'Enacted (Act)'
  | 'Withdrawn'
  | 'Lapsed'
  | 'Rejected'
  | 'Other verified status';

export type BillDocKind =
  | 'Original Bill (As Introduced)'
  | 'Statement of Objects and Reasons'
  | 'Financial / Delegated Legislation Memorandum'
  | 'List of Amendments'
  | 'Bill (As Passed by One House)'
  | 'Bill (As Passed by Both Houses)'
  | 'Committee Report'
  | 'Debate Record'
  | 'Government Response'
  | 'Official Act / Gazette Publication'
  | 'Secondary Research Brief';

export interface BillDocumentEntry {
  id: string;
  kind: BillDocKind;
  title: string;
  institution: string;
  versionLabel: string;
  publicationDate: string | null;
  documentUrl: string;
  sha256: string;
  retrievedAt: string;
  isAmendedVersion: boolean;
  isOfficial: boolean;
  verificationStatus: VerificationStatus;
  sharedSourceId?: string;
}

export interface BillTimelineEvent {
  id: string;
  date: string;
  house: House | 'Parliament / President' | 'Gazette';
  stageLabel: string;
  statusTag: LegislativeStatus;
  description: string;
  isCompleted: boolean;
  sourceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface BillAmendment {
  id: string;
  date: string;
  house: House;
  movedBy: string;
  summary: string;
  outcome: 'Proposed' | 'Adopted' | 'Rejected' | 'Withdrawn' | 'Unverified';
  sourceIds: string[];
}

export interface CommitteeExamination {
  id: string;
  committeeName: string;
  referralDate: string;
  reportDate: string | null;
  reportTitle: string;
  reportUrl: string;
  recommendations: string;
  governmentResponse: string;
  acceptanceStatus:
    | 'Pending response'
    | 'Accepted'
    | 'Partially accepted'
    | 'Rejected'
    | 'Not verified';
  sourceIds: string[];
}

export interface BillDiscussionLink {
  id: string;
  date: string;
  house: House;
  participants: string[];
  ministerialResponse: string;
  summary: string;
  debateUrl?: string;
  briefingDate?: string;
  sourceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface BillExplanation {
  whatItIsAbout: string;
  whyIntroduced: string;
  problemAddressed: string;
  proposedChanges: string;
  lawsAffected: string;
  whoCouldBeAffected: string;
  mainProvisions: string;
  potentialImplications: string;
  /** Distinguishes stated objectives in the Bill from LokLekha analysis */
  statedObjectives: string;
  loklekhaAnalysis: string;
  provisionReferences: string;
  aiAssisted: boolean;
  verificationStatus: VerificationStatus;
}

export interface CitizenImplications {
  groupsAffected: string;
  rightsAndObligations: string;
  governmentResponsibilities: string;
  financialOrAdminImplications: string;
  implementationRequirements: string;
  explicitTextNote: string;
  interpretationNote: string;
  uncertaintiesNote: string;
  futureRulesNote: string;
  verificationStatus: VerificationStatus;
}

export interface BillStatusHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  statusAfter: LegislativeStatus;
}

export interface BillRecord {
  id: string; // URL-safe stable slug or official identifier
  officialTitle: string;
  shortTitle?: string;
  billNumber: string;
  category: BillCategory;
  isGovernmentBill: boolean;
  introducingHouse: House;
  introductionDate: string;
  introductionYear: number;
  introducingMember: string;
  ministry: string;
  sessionName: string;
  plainSummary: string;
  currentStatus: LegislativeStatus;
  latestDevelopment: string;
  fullTextUrl: string;
  actNumber?: string;
  assentDate?: string;
  gazetteNotificationRef?: string;
  gazetteUrl?: string;
  explanation: BillExplanation;
  implications: CitizenImplications;
  timeline: BillTimelineEvent[];
  amendments: BillAmendment[];
  committees: CommitteeExamination[];
  discussions: BillDiscussionLink[];
  documents: BillDocumentEntry[];
  sharedSources?: SourceDocument[];
  statusHistory: BillStatusHistoryEntry[];
  publicationStatus: 'draft' | 'awaiting_verification' | 'published';
  verificationStatus: VerificationStatus;
  lastUpdatedAt: string;
}

export const BILL_CATEGORIES: Array<{
  category: BillCategory;
  procedureNote: string;
}> = [
  {
    category: 'Government Bill',
    procedureNote: 'Introduced by a Minister. Generally follows introduction, discussion/committee review, consideration, and passage in both Houses before Presidential assent.',
  },
  {
    category: 'Private Members’ Bill',
    procedureNote: 'Introduced by any MP who is not a Minister. Considered on allocated Private Members’ Business days; requires prior notice.',
  },
  {
    category: 'Money Bill',
    procedureNote: 'Article 110 — can be introduced only in Lok Sabha on the President’s recommendation. Rajya Sabha may recommend amendments within 14 days but cannot reject it.',
  },
  {
    category: 'Financial Bill (Category A)',
    procedureNote: 'Article 117(1) — contains Article 110 matters alongside other provisions. Introduced only in Lok Sabha, but follows ordinary bicameral passage rules thereafter.',
  },
  {
    category: 'Financial Bill (Category B)',
    procedureNote: 'Article 117(3) — involves expenditure from the Consolidated Fund of India. Can be introduced in either House; requires Presidential recommendation for consideration.',
  },
  {
    category: 'Constitutional Amendment Bill',
    procedureNote: 'Article 368 — requires a special majority in each House separately (no joint sitting). Certain federal provisions also require ratification by at least half of the State Legislatures.',
  },
  {
    category: 'Ordinance Replacing Bill',
    procedureNote: 'Introduced to replace a promulgated Ordinance before it expires six weeks after Parliament reassembles.',
  },
  {
    category: 'Other Legislative Category',
    procedureNote: 'Special or statutory bills whose procedure must be verified directly against the official Rules of Procedure and relevant constitutional articles.',
  },
];

export const LEGISLATIVE_STATUSES: LegislativeStatus[] = [
  'Proposed',
  'Scheduled',
  'Discussed',
  'Referred to Committee',
  'Passed by Lok Sabha',
  'Passed by Rajya Sabha',
  'Passed by both Houses',
  'Awaiting assent',
  'Assented',
  'Enacted (Act)',
  'Withdrawn',
  'Lapsed',
  'Rejected',
  'Other verified status',
];

export const STATUS_TONES: Record<LegislativeStatus, string> = {
  Proposed: 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]',
  Scheduled: 'border-[#8F641B]/30 bg-[#C99A45]/10 text-[#6D4B13]',
  Discussed: 'border-[#1A365D]/30 bg-[#1A365D]/8 text-[#1A365D]',
  'Referred to Committee': 'border-[#B85D16]/35 bg-[#B85D16]/8 text-[#8C450E]',
  'Passed by Lok Sabha': 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]',
  'Passed by Rajya Sabha': 'border-[#8B2635]/30 bg-[#8B2635]/8 text-[#7A1E2C]',
  'Passed by both Houses': 'border-[#22543D]/40 bg-[#22543D]/12 text-[#1D4733]',
  'Awaiting assent': 'border-[#8F641B]/40 bg-[#C99A45]/15 text-[#6D4B13]',
  Assented: 'border-[#22543D]/45 bg-[#22543D]/15 text-[#173A29]',
  'Enacted (Act)': 'border-[#22543D]/50 bg-[#22543D] text-[#FBF8F3]',
  Withdrawn: 'border-[#594E43]/30 bg-[#EAE1D2] text-[#3E352D]',
  Lapsed: 'border-[#594E43]/30 bg-[#EAE1D2] text-[#594E43]',
  Rejected: 'border-[#8B2635]/35 bg-[#8B2635]/10 text-[#7A1E2C]',
  'Other verified status': 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]',
};

export const OFFICIAL_BILL_SOURCES = [
  {
    name: 'Lok Sabha — Digital Sansad',
    url: 'https://sansad.in/ls',
    scope: 'Introduced Bills, debates, voting, and legislative business (Lower House).',
    type: 'Official Record',
  },
  {
    name: 'Rajya Sabha — Digital Sansad',
    url: 'https://sansad.in/rs',
    scope: 'Introduced Bills, debates, revisions, and legislative business (Upper House).',
    type: 'Official Record',
  },
  {
    name: 'Parliament Digital Library',
    url: 'https://elibrary.sansad.in/home',
    scope: 'Downloadable historical and session debate PDFs.',
    type: 'Official Record',
  },
  {
    name: 'India Code',
    url: 'https://www.indiacode.nic.in/',
    scope: 'Enacted Central Acts only (bare Act PDFs — not pending Bills).',
    type: 'Official Record',
  },
  {
    name: 'e-Gazette of India',
    url: 'https://egazette.gov.in/',
    scope: 'Extraordinary Gazette publications for enacted Acts, Ordinances, and Rules.',
    type: 'Official Record',
  },
  {
    name: 'PRS Legislative Research',
    url: 'https://prsindia.org',
    scope: 'Independent secondary research briefs — never substituted for official records.',
    type: 'Independent Research',
  },
] as const;

export function createEmptyBill(id: string): BillRecord {
  const year = new Date().getFullYear();
  return {
    id,
    officialTitle: '',
    billNumber: '',
    category: 'Government Bill',
    isGovernmentBill: true,
    introducingHouse: 'Lok Sabha',
    introductionDate: `${year}-01-01`,
    introductionYear: year,
    introducingMember: '',
    ministry: '',
    sessionName: '',
    plainSummary: '',
    currentStatus: 'Proposed',
    latestDevelopment: '',
    fullTextUrl: '',
    explanation: {
      whatItIsAbout: '',
      whyIntroduced: '',
      problemAddressed: '',
      proposedChanges: '',
      lawsAffected: '',
      whoCouldBeAffected: '',
      mainProvisions: '',
      potentialImplications: '',
      statedObjectives: '',
      loklekhaAnalysis: '',
      provisionReferences: '',
      aiAssisted: false,
      verificationStatus: 'unverified',
    },
    implications: {
      groupsAffected: '',
      rightsAndObligations: '',
      governmentResponsibilities: '',
      financialOrAdminImplications: '',
      implementationRequirements: '',
      explicitTextNote: '',
      interpretationNote: '',
      uncertaintiesNote: '',
      futureRulesNote: '',
      verificationStatus: 'unverified',
    },
    timeline: [],
    amendments: [],
    committees: [],
    discussions: [],
    documents: [],
    statusHistory: [],
    publicationStatus: 'draft',
    verificationStatus: 'unverified',
    lastUpdatedAt: new Date().toISOString(),
  };
}
