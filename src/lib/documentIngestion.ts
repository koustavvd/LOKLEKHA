import type {
  BillActivity,
  DailyBriefingReport,
  House,
  KeyDevelopment,
  ParliamentaryQuestion,
  SourceDocument,
} from '../data/briefingSchema';

/**
 * Computes a real SHA-256 hex digest using Web Crypto so uploaded/pasted
 * parliamentary documents can be deduplicated and version-tracked honestly.
 */
export async function computeSha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Strips HTML tags cleanly when an administrator uploads a saved HTML bulletin/page. */
export function extractPlainText(raw: string, filename?: string): string {
  const isHtml =
    filename?.toLowerCase().endsWith('.html') ||
    filename?.toLowerCase().endsWith('.htm') ||
    /<\/?[a-z][\s\S]*>/i.test(raw);
  if (!isHtml) return raw.replace(/\r\n/g, '\n').trim();

  const doc = new DOMParser().parseFromString(raw, 'text/html');
  doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
  return (doc.body.textContent ?? '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export interface DuplicateCheckResult {
  kind: 'unique' | 'exact_duplicate' | 'revised_url';
  existing?: SourceDocument;
}

export function detectDuplicateSource(
  sources: SourceDocument[],
  sha256: string,
  documentUrl: string,
): DuplicateCheckResult {
  const exact = sources.find((s) => s.sha256 === sha256);
  if (exact) return {kind: 'exact_duplicate', existing: exact};
  const sameUrl = sources.find(
    (s) => documentUrl.trim() && s.documentUrl.trim().toLowerCase() === documentUrl.trim().toLowerCase(),
  );
  if (sameUrl) return {kind: 'revised_url', existing: sameUrl};
  return {kind: 'unique'};
}

export interface ExtractionDraftResult {
  developments: KeyDevelopment[];
  questions: ParliamentaryQuestion[];
  bills: BillActivity[];
  flags: string[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Deterministic, source-locked extractor.
 * Strictly quotes lines directly present inside the uploaded source document.
 * Marks EVERY extracted item `unverified` and `aiAssisted: true` so a human
 * reviewer must confirm attribution and facts before publication.
 */
export function extractDraftFromSource(
  source: SourceDocument,
  fallbackDate: string,
): ExtractionDraftResult {
  const text = source.rawText?.trim() ?? '';
  const house: House = source.house === 'Rajya Sabha' ? 'Rajya Sabha' : 'Lok Sabha';
  const date = source.parliamentaryDate || fallbackDate;
  const flags: string[] = [];

  if (!text) {
    flags.push(`Source "${source.title}" has no extracted text body. Upload text/HTML or paste content before extracting.`);
    return {developments: [], questions: [], bills: [], flags};
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const developments: KeyDevelopment[] = [];
  const questions: ParliamentaryQuestion[] = [];
  const bills: BillActivity[] = [];

  const questionRe = /(?:(Starred|Unstarred)\s+Question\s+No\.?\s*|Q\.?\s*No\.?\s*)(\d{1,5})/i;
  const billRe = /The\s+[A-Z][A-Za-z0-9\s(),\-–]{4,120}\sBill,\s*(?:19|20)\d{2}/;
  const ministryRe = /Ministry of [A-Z][A-Za-z\s,&\-]{2,70}/;
  const memberRe = /\b(?:Shri|Smt\.|Dr\.|Ms\.|Prof\.)\s+[A-Z][A-Za-z.\s]{2,40}/g;

  const seenQ = new Set<string>();
  const seenBills = new Set<string>();

  lines.forEach((line, idx) => {
    const qMatch = line.match(questionRe);
    if (qMatch && !seenQ.has(qMatch[2])) {
      seenQ.add(qMatch[2]);
      const snippet = [line, lines[idx + 1] ?? ''].filter(Boolean).join(' ').slice(0, 460);
      const ministryMatch = snippet.match(ministryRe);
      const memberMatch = snippet.match(memberRe);
      const typeLabel =
        qMatch[1]?.toLowerCase() === 'starred' ? 'Starred' : 'Unstarred';
      questions.push({
        id: makeId('q'),
        house,
        date,
        questionNumber: qMatch[2],
        questionType: typeLabel,
        askedBy: memberMatch?.[0]?.trim() ?? 'Unverified — confirm in source',
        ministry: ministryMatch?.[0]?.trim() ?? 'Unverified — confirm ministry',
        questionText: snippet,
        ministerialAnswer: '',
        sourceIds: [source.id],
        verificationStatus: 'unverified',
      });
    }

    const bMatch = line.match(billRe);
    if (bMatch && !seenBills.has(bMatch[0])) {
      const billName = bMatch[0].trim();
      seenBills.add(billName);
      const ministryMatch = line.match(ministryRe);
      bills.push({
        id: makeId('bill'),
        billName,
        house,
        stage: 'Under Consideration',
        dateActivity: line.slice(0, 340),
        ministryOrMember: ministryMatch?.[0]?.trim() ?? 'Unverified — confirm in source',
        documentUrl: source.documentUrl,
        sourceIds: [source.id],
        verificationStatus: 'unverified',
      });
    }
  });

  // Extract up to 2 substantive candidate paragraphs strictly as quoted excerpts
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 110);

  for (const para of paragraphs.slice(0, 2)) {
    const members = Array.from(new Set(para.match(memberRe) ?? [])).slice(0, 4);
    developments.push({
      id: makeId('dev'),
      house,
      date,
      headline: para.split(/[.;:]/)[0].slice(0, 96).trim() || 'Extracted item (edit headline)',
      whatHappened: para.slice(0, 420),
      participants: members,
      whyItMatters: '',
      sourceIds: [source.id],
      sourceExcerpt: para.slice(0, 280),
      verificationStatus: 'unverified',
      aiAssisted: true,
    });
  }

  if (source.isUncorrectedRecord) {
    flags.push('Source is marked as an uncorrected debate record — do not describe as final corrected record.');
  }
  if (questions.some((q) => !q.ministerialAnswer)) {
    flags.push('One or more extracted questions need their ministerial reply pasted and verified from the source PDF.');
  }
  if (bills.length > 0) {
    flags.push('Confirm each bill’s exact legislative stage (do not label as Passed unless verified in the official record).');
  }
  if (developments.length === 0 && questions.length === 0 && bills.length === 0) {
    flags.push('No structured questions, bills, or long paragraphs matched deterministic rules. Add items manually from the source document.');
  }

  return {developments, questions, bills, flags};
}

/** Validates publication readiness before any report can transition to Published. */
export function validateReportForPublish(report: DailyBriefingReport): string[] {
  const issues: string[] = [];
  const sourceSet = new Set(report.sources.map((s) => s.id));

  if (report.sources.length === 0) {
    issues.push('Attach at least one official source document before publishing.');
  }

  for (const dev of report.keyDevelopments) {
    if (!dev.sourceIds.some((id) => sourceSet.has(id))) {
      issues.push(`Key development "${dev.headline}" lacks a valid attached source.`);
    }
    if (dev.verificationStatus !== 'verified') {
      issues.push(`Key development "${dev.headline}" is not marked verified.`);
    }
  }

  for (const disc of report.discussions) {
    if (!disc.sourceIds.some((id) => sourceSet.has(id))) {
      issues.push(`Discussion "${disc.topic}" lacks a valid attached source.`);
    }
    if (disc.verificationStatus !== 'verified') {
      issues.push(`Discussion "${disc.topic}" is not marked verified.`);
    }
  }

  for (const q of report.questions) {
    if (!q.sourceIds.some((id) => sourceSet.has(id))) {
      issues.push(`Question #${q.questionNumber} lacks a valid attached source.`);
    }
  }

  for (const b of report.bills) {
    if (!b.sourceIds.some((id) => sourceSet.has(id))) {
      issues.push(`Bill "${b.billName}" lacks a valid attached source.`);
    }
  }

  for (const imp of report.citizenImplications) {
    if (!imp.sourceIds.some((id) => sourceSet.has(id))) {
      issues.push(`Citizen implication "${imp.title}" lacks a valid attached source.`);
    }
  }

  return issues;
}
