import {type ChangeEvent, useMemo, useState} from 'react';
import {
  type DailyBriefingReport,
  type DocumentType,
  type House,
  REPORT_STATUS_META,
  type ReportStatus,
  type SittingStatus,
  type SourceDocument,
} from '../data/briefingSchema';
import {
  exportBriefingsJson,
  getReportForDate,
  getSortedDates,
  loadBriefings,
  parseImportedBriefings,
  saveBriefings,
  upsertReportWithRevision,
} from '../lib/briefingStore';
import {
  computeSha256,
  detectDuplicateSource,
  extractDraftFromSource,
  extractPlainText,
  validateReportForPublish,
} from '../lib/documentIngestion';
import {Link} from '../lib/router';
import {ReportStatusBadge, VerificationBadge} from '../components/briefing/StatusBadge';
import {Breadcrumbs} from '../components/platform/Breadcrumbs';

const SESSION_AUTH_KEY = 'loklekha.admin.unlocked';
const DOC_TYPES: DocumentType[] = [
  'Official Synopsis',
  'List of Business',
  'Bulletin',
  'Uncorrected Debate',
  'Edited Debate',
  'Questions & Answers',
  'Bill Text',
  'Committee Report',
  'Press Release',
  'Secondary Research',
  'Other',
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function BriefingAdminPage() {
  const [unlocked, setUnlocked] = useState<boolean>(
    () => window.sessionStorage.getItem(SESSION_AUTH_KEY) === '1',
  );
  const [reviewerName, setReviewerName] = useState('Editorial Reviewer');
  const [passphrase, setPassphrase] = useState('');
  const [authError, setAuthError] = useState('');

  const [briefings, setBriefings] = useState(() => loadBriefings());
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const dates = getSortedDates(loadBriefings());
    return dates[0] ?? todayIso();
  });

  // Source ingestion form state
  const [srcTitle, setSrcTitle] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcInstitution, setSrcInstitution] = useState('Digital Sansad — Lok Sabha');
  const [srcHouse, setSrcHouse] = useState<House | 'Both Houses' | 'Secondary'>('Lok Sabha');
  const [srcType, setSrcType] = useState<DocumentType>('Official Synopsis');
  const [srcPubDate, setSrcPubDate] = useState('');
  const [srcRawText, setSrcRawText] = useState('');
  const [feedback, setFeedback] = useState<{tone: 'ok' | 'warn' | 'err'; text: string} | null>(null);

  const report: DailyBriefingReport = useMemo(
    () => getReportForDate(briefings, selectedDate),
    [briefings, selectedDate],
  );

  const publishIssues = useMemo(() => validateReportForPublish(report), [report]);
  const storedDates = useMemo(() => getSortedDates(briefings), [briefings]);

  const handleUnlock = () => {
    if (passphrase.trim().length < 6) {
      setAuthError('Enter a reviewer passphrase of at least 6 characters (local session gate).');
      return;
    }
    window.sessionStorage.setItem(SESSION_AUTH_KEY, '1');
    setAuthError('');
    setUnlocked(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.pdf')) {
      setFeedback({
        tone: 'warn',
        text: `PDF metadata noted ("${file.name}"). In-browser PDF parsing is not enabled; paste extracted text or upload HTML/TXT while attaching the official PDF URL.`,
      });
      if (!srcTitle) setSrcTitle(file.name.replace(/\.pdf$/i, ''));
      return;
    }
    const text = await file.text();
    const cleaned = extractPlainText(text, file.name);
    setSrcRawText(cleaned);
    if (!srcTitle) setSrcTitle(file.name.replace(/\.(html?|txt|md|json)$/i, ''));
    setFeedback({tone: 'ok', text: `Loaded "${file.name}" (${cleaned.length} characters extracted).`});
  };

  const handleIngestSource = async () => {
    if (!srcTitle.trim() || (!srcUrl.trim() && !srcRawText.trim())) {
      setFeedback({
        tone: 'err',
        text: 'Provide a source title and either an official URL or extracted document text.',
      });
      return;
    }

    const digestInput = srcRawText.trim() || `${srcTitle}|${srcUrl}|${selectedDate}`;
    const sha256 = await computeSha256(digestInput);
    const dup = detectDuplicateSource(report.sources, sha256, srcUrl);

    if (dup.kind === 'exact_duplicate') {
      setFeedback({
        tone: 'warn',
        text: `Duplicate detected — exact SHA-256 match with existing source "${dup.existing?.title}" (${sha256.slice(0, 12)}…).`,
      });
      return;
    }

    const now = new Date().toISOString();
    let updatedSources: SourceDocument[];
    let actionLabel = 'Source document added';

    if (dup.kind === 'revised_url' && dup.existing) {
      const nextVersion = dup.existing.currentVersion + 1;
      const revised: SourceDocument = {
        ...dup.existing,
        title: srcTitle.trim(),
        documentType: srcType,
        publicationDate: srcPubDate || dup.existing.publicationDate,
        retrievedAt: now,
        currentVersion: nextVersion,
        sha256,
        rawText: srcRawText.trim() || dup.existing.rawText,
        isUncorrectedRecord: srcType === 'Uncorrected Debate',
        versions: [
          {
            version: nextVersion,
            sha256,
            recordedAt: now,
            documentUrl: srcUrl.trim(),
            note: 'Revised content uploaded for same source URL',
            rawTextExcerpt: srcRawText.trim().slice(0, 200),
          },
          ...dup.existing.versions,
        ],
      };
      updatedSources = report.sources.map((s) => (s.id === dup.existing?.id ? revised : s));
      actionLabel = `Source revised (v${nextVersion})`;
    } else {
      const newSrc: SourceDocument = {
        id: `src_${Date.now().toString(36)}`,
        title: srcTitle.trim(),
        institution: srcInstitution.trim() || 'Official Parliamentary Portal',
        house: srcHouse,
        documentType: srcType,
        documentUrl: srcUrl.trim(),
        parliamentaryDate: selectedDate,
        publicationDate: srcPubDate || null,
        retrievedAt: now,
        currentVersion: 1,
        sha256,
        verificationStatus: 'unverified',
        rawText: srcRawText.trim() || undefined,
        isUncorrectedRecord: srcType === 'Uncorrected Debate',
        versions: [
          {
            version: 1,
            sha256,
            recordedAt: now,
            documentUrl: srcUrl.trim(),
            note: 'Initial ingest',
            rawTextExcerpt: srcRawText.trim().slice(0, 200),
          },
        ],
      };
      updatedSources = [...report.sources, newSrc];
    }

    const lsCount = updatedSources.filter(
      (s) => s.house === 'Lok Sabha' || s.house === 'Both Houses',
    ).length;
    const rsCount = updatedSources.filter(
      (s) => s.house === 'Rajya Sabha' || s.house === 'Both Houses',
    ).length;

    const nextReport: DailyBriefingReport = {
      ...report,
      sources: updatedSources,
      houses: {
        'Lok Sabha': {...report.houses['Lok Sabha'], documentsPublished: lsCount},
        'Rajya Sabha': {...report.houses['Rajya Sabha'], documentsPublished: rsCount},
      },
    };

    const nextStatus: ReportStatus =
      report.publicationStatus === 'not_available'
        ? 'collecting_documents'
        : report.publicationStatus === 'published'
          ? 'updated_with_documents'
          : report.publicationStatus;

    const nextMap = upsertReportWithRevision(
      briefings,
      nextReport,
      actionLabel,
      `${srcTitle.trim()} (sha256 ${sha256.slice(0, 12)}…)`,
      reviewerName,
      nextStatus,
    );
    setBriefings(nextMap);
    setSrcTitle('');
    setSrcUrl('');
    setSrcRawText('');
    setFeedback({tone: 'ok', text: `${actionLabel}: SHA-256 ${sha256.slice(0, 16)}…`});
  };

  const handleExtractDraft = (source: SourceDocument) => {
    const result = extractDraftFromSource(source, selectedDate);
    const nextReport: DailyBriefingReport = {
      ...report,
      keyDevelopments: [...report.keyDevelopments, ...result.developments],
      questions: [...report.questions, ...result.questions],
      bills: [...report.bills, ...result.bills],
      reviewNotes: [...result.flags, ...report.reviewNotes].slice(0, 12),
    };
    const nextMap = upsertReportWithRevision(
      briefings,
      nextReport,
      'Source-locked draft extracted',
      `Extracted ${result.developments.length} development(s), ${result.questions.length} question(s), ${result.bills.length} bill(s) from "${source.title}".`,
      reviewerName,
      'draft_generated',
    );
    setBriefings(nextMap);
    setFeedback({
      tone: 'ok',
      text: `Extracted ${result.developments.length} developments, ${result.questions.length} questions, ${result.bills.length} bills — all marked Unverified for human review.`,
    });
  };

  const handleVerifySource = (sourceId: string) => {
    const nextReport: DailyBriefingReport = {
      ...report,
      sources: report.sources.map((s) =>
        s.id === sourceId ? {...s, verificationStatus: 'verified'} : s,
      ),
    };
    setBriefings(
      upsertReportWithRevision(
        briefings,
        nextReport,
        'Source verified',
        `Marked source ${sourceId} verified.`,
        reviewerName,
      ),
    );
  };

  const handleToggleDevVerified = (devId: string) => {
    const nextReport: DailyBriefingReport = {
      ...report,
      keyDevelopments: report.keyDevelopments.map((d) =>
        d.id === devId
          ? {
              ...d,
              verificationStatus: d.verificationStatus === 'verified' ? 'unverified' : 'verified',
            }
          : d,
      ),
    };
    setBriefings(
      upsertReportWithRevision(
        briefings,
        nextReport,
        'Development verification updated',
        `Toggled verification on item ${devId}.`,
        reviewerName,
      ),
    );
  };

  const handleUpdateMeta = (
    field: 'sessionName' | 'summary',
    value: string,
  ) => {
    const nextReport = {...report, [field]: value};
    setBriefings(
      upsertReportWithRevision(
        briefings,
        nextReport,
        'Report metadata edited',
        `Updated ${field}.`,
        reviewerName,
      ),
    );
  };

  const handleHouseStatus = (house: House, status: SittingStatus) => {
    const nextReport: DailyBriefingReport = {
      ...report,
      houses: {
        ...report.houses,
        [house]: {...report.houses[house], sittingStatus: status},
      },
    };
    setBriefings(
      upsertReportWithRevision(
        briefings,
        nextReport,
        `${house} sitting status updated`,
        `Set ${house} to "${status}".`,
        reviewerName,
      ),
    );
  };

  const handleTransitionStatus = (target: ReportStatus) => {
    if (
      (target === 'published' || target === 'updated_with_documents') &&
      publishIssues.length > 0
    ) {
      setFeedback({
        tone: 'err',
        text: `Cannot publish yet: ${publishIssues[0]}`,
      });
      return;
    }
    const nextReport: DailyBriefingReport = {
      ...report,
      reviewedBy: reviewerName,
      publishedAt:
        target === 'published' ? new Date().toISOString() : report.publishedAt,
      verificationStatus:
        target === 'published' || target === 'updated_with_documents'
          ? 'verified'
          : report.verificationStatus,
    };
    setBriefings(
      upsertReportWithRevision(
        briefings,
        nextReport,
        `Status changed to ${REPORT_STATUS_META[target].label}`,
        `Transitioned by ${reviewerName}.`,
        reviewerName,
        target,
      ),
    );
    setFeedback({tone: 'ok', text: `Report status set to "${REPORT_STATUS_META[target].label}".`});
  };

  const handleExport = () => {
    const blob = new Blob([exportBriefingsJson(briefings)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `loklekha-briefings-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = parseImportedBriefings(await file.text());
      const merged = {...briefings, ...imported};
      saveBriefings(merged);
      setBriefings(merged);
      setFeedback({tone: 'ok', text: `Imported ${Object.keys(imported).length} date report(s).`});
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to import JSON.',
      });
    }
  };

  if (!unlocked) {
    return (
      <div className="max-w-[540px] py-6">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Daily Parliament Briefing', to: '/today/parliament'},
            {label: 'Review Console'},
          ]}
        />
        <p className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
          Protected Editorial Workflow
        </p>
        <h1 className="mt-2 font-serif text-[2.3rem] font-medium text-[#1D1814]">
          Briefing Review Console
        </h1>
        <p className="mt-3 text-[0.94rem] leading-[1.65] text-[#594E43]">
          All parliamentary summaries and extracted drafts must be reviewed against primary source
          documents before publication.
        </p>
        <div className="mt-5 rounded-sm border border-[#8F641B]/30 bg-[#C99A45]/10 p-4 text-[0.83rem] leading-[1.55] text-[#6D4B13]">
          <strong>Local Prototype Gate:</strong> This frontend-only stage uses a session passphrase
          stored in <code className="font-mono">sessionStorage</code> and persists records in{' '}
          <code className="font-mono">localStorage</code>. Production authentication must use
          server-side auth (e.g. Supabase Auth + Row-Level Security).
        </div>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#594E43]">
              Reviewer Name
            </span>
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="mt-1.5 w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-2 text-[0.9rem]"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#594E43]">
              Session Passphrase (min 6 characters)
            </span>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
              className="mt-1.5 w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-2 text-[0.9rem]"
            />
          </label>
          {authError && <p className="text-[0.84rem] text-[#7A1E2C]">{authError}</p>}
          <button
            type="button"
            onClick={handleUnlock}
            className="rounded-sm bg-[#1A365D] px-5 py-2.5 font-mono text-[0.7rem] font-medium tracking-[0.1em] text-[#FBF8F3] uppercase hover:bg-[#152B4A]"
          >
            Enter Review Console
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="border-b border-[#DDD2BF] pb-6">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Daily Parliament Briefing', to: '/today/parliament'},
            {label: 'Review Console'},
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-[2.2rem] font-medium text-[#1D1814]">
              Briefing Review Console
            </h1>
            <p className="mt-1 text-[0.9rem] text-[#594E43]">
              Ingest official sources, run deterministic extraction, verify every citation, and
              approve publication.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ReportStatusBadge status={report.publicationStatus} />
            <Link
              to="/today/parliament"
              className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.66rem] text-[#1A365D] uppercase"
            >
              View Public Briefing →
            </Link>
          </div>
        </div>
      </header>

      {feedback && (
        <div
          role="status"
          className={`rounded-sm border px-4 py-3 text-[0.88rem] ${
            feedback.tone === 'ok'
              ? 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]'
              : feedback.tone === 'warn'
                ? 'border-[#8F641B]/35 bg-[#C99A45]/12 text-[#6D4B13]'
                : 'border-[#8B2635]/30 bg-[#8B2635]/8 text-[#7A1E2C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Report selection & Export/Import */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-5">
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#594E43]">
              Sitting Date
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="mt-1 block rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.82rem]"
            />
          </label>
          {storedDates.length > 0 && (
            <div className="text-[0.8rem] text-[#594E43]">
              Saved: {storedDates.join(', ')}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.66rem] uppercase text-[#1D1814] hover:border-[#1A365D]/40"
          >
            Export JSON
          </button>
          <label className="cursor-pointer rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.66rem] uppercase text-[#1D1814] hover:border-[#1A365D]/40">
            Import JSON
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </section>

      {/* Metadata & House Status */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
          <h2 className="font-serif text-[1.35rem] font-medium">Session & Summary</h2>
          <label className="block">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Parliamentary Session Name (only when verified)
            </span>
            <input
              type="text"
              value={report.sessionName}
              onChange={(e) => handleUpdateMeta('sessionName', e.target.value)}
              placeholder="e.g., Official session name from bulletin"
              className="mt-1 w-full rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Verified Executive Summary
            </span>
            <textarea
              rows={3}
              value={report.summary}
              onChange={(e) => handleUpdateMeta('summary', e.target.value)}
              placeholder="Concise, source-backed summary for citizens…"
              className="mt-1 w-full rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
          <h2 className="font-serif text-[1.35rem] font-medium">House Sitting Status</h2>
          {(['Lok Sabha', 'Rajya Sabha'] as House[]).map((house) => (
            <label key={house} className="block">
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#6F6254]">
                {house}
              </span>
              <select
                value={report.houses[house].sittingStatus}
                onChange={(e) => handleHouseStatus(house, e.target.value as SittingStatus)}
                className="mt-1 w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-2 text-[0.88rem]"
              >
                <option value="unknown">Sitting Status Unverified</option>
                <option value="sitting">Sitting Day</option>
                <option value="non_sitting">Non-Sitting Day (Verified)</option>
                <option value="adjourned">Adjourned</option>
                <option value="recess">Parliament in Recess</option>
              </select>
            </label>
          ))}
        </div>
      </section>

      {/* Ingest Official Source Document */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6">
        <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
          1. Ingest Official Source Document
        </h2>
        <p className="mt-1 text-[0.86rem] text-[#594E43]">
          Computes a real SHA-256 content hash, detects duplicates, and tracks revisions when the
          same URL receives updated text.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <input
            type="text"
            value={srcTitle}
            onChange={(e) => setSrcTitle(e.target.value)}
            placeholder="Source title (e.g., Lok Sabha Bulletin Part I)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <input
            type="url"
            value={srcUrl}
            onChange={(e) => setSrcUrl(e.target.value)}
            placeholder="Official URL (https://sansad.in/…)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <input
            type="text"
            value={srcInstitution}
            onChange={(e) => setSrcInstitution(e.target.value)}
            placeholder="Institution"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={srcHouse}
              onChange={(e) => setSrcHouse(e.target.value as House | 'Both Houses' | 'Secondary')}
              className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
            >
              <option value="Lok Sabha">Lok Sabha</option>
              <option value="Rajya Sabha">Rajya Sabha</option>
              <option value="Both Houses">Both Houses</option>
              <option value="Secondary">Secondary Research</option>
            </select>
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value as DocumentType)}
              className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <label className="block">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Original Publication Date (optional)
            </span>
            <input
              type="date"
              value={srcPubDate}
              onChange={(e) => setSrcPubDate(e.target.value)}
              className="mt-1 w-full rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Upload HTML / TXT / MD (or note PDF filename)
            </span>
            <input
              type="file"
              accept=".txt,.html,.htm,.md,.json,.pdf"
              onChange={handleFileUpload}
              className="mt-1 block w-full text-[0.82rem] text-[#594E43]"
            />
          </label>
        </div>

        <textarea
          rows={5}
          value={srcRawText}
          onChange={(e) => setSrcRawText(e.target.value)}
          placeholder="Paste official text excerpt from the downloaded parliamentary PDF / HTML…"
          className="mt-4 w-full rounded-sm border border-[#DDD2BF] p-3 font-mono text-[0.78rem]"
        />

        <button
          type="button"
          onClick={handleIngestSource}
          className="mt-4 rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#FBF8F3] uppercase hover:bg-[#152B4A]"
        >
          Hash & Attach Source Document
        </button>
      </section>

      {/* Collected Sources + Extract & Draft */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6">
        <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
          2. Collected Sources & Extraction ({report.sources.length})
        </h2>
        {report.sources.length === 0 ? (
          <p className="mt-3 text-[0.88rem] text-[#6F6254]">No sources attached for {selectedDate} yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#EAE1D2]">
            {report.sources.map((src) => (
              <li key={src.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#1D1814]">{src.title}</span>
                    <VerificationBadge status={src.verificationStatus} />
                    <span className="font-mono text-[0.64rem] text-[#6F6254]">
                      v{src.currentVersion} · {src.sha256.slice(0, 12)}…
                    </span>
                  </div>
                  <p className="mt-1 text-[0.8rem] text-[#594E43]">
                    {src.house} · {src.documentType}
                    {src.isUncorrectedRecord ? ' (Uncorrected)' : ''} ·{' '}
                    {src.rawText ? `${src.rawText.length} chars` : 'Metadata only'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleExtractDraft(src)}
                    className="rounded-sm border border-[#B85D16]/40 bg-[#B85D16]/8 px-3 py-1 font-mono text-[0.64rem] uppercase text-[#8C450E]"
                  >
                    Extract Draft
                  </button>
                  {src.verificationStatus !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => handleVerifySource(src.id)}
                      className="rounded-sm border border-[#22543D]/40 bg-[#22543D]/8 px-3 py-1 font-mono text-[0.64rem] uppercase text-[#1D4733]"
                    >
                      Verify Source
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Review Gate & Extracted Claims */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6">
        <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
          3. Verify Claims & Publication Gate
        </h2>

        {report.keyDevelopments.length > 0 && (
          <div className="mt-4 divide-y divide-[#EAE1D2] border-y border-[#EAE1D2]">
            {report.keyDevelopments.map((d) => (
              <div key={d.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#1D1814]">{d.headline}</span>
                    <VerificationBadge status={d.verificationStatus} />
                  </div>
                  <p className="mt-0.5 text-[0.8rem] text-[#594E43] line-clamp-2">{d.whatHappened}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleDevVerified(d.id)}
                  className="shrink-0 rounded-sm border border-[#DDD2BF] px-3 py-1 font-mono text-[0.62rem] uppercase text-[#1A365D]"
                >
                  {d.verificationStatus === 'verified' ? 'Mark Unverified' : 'Mark Verified'}
                </button>
              </div>
            ))}
          </div>
        )}

        {publishIssues.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-[0.84rem] text-[#7A1E2C]">
            {publishIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              'collecting_documents',
              'awaiting_verification',
              'published',
              'updated_with_documents',
            ] as ReportStatus[]
          ).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => handleTransitionStatus(status)}
              className={`rounded-sm px-3.5 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.08em] ${
                status === 'published'
                  ? 'bg-[#22543D] text-[#FBF8F3] hover:bg-[#1A4230]'
                  : 'border border-[#DDD2BF] bg-[#F3EDE2] text-[#1D1814] hover:border-[#1A365D]/40'
              }`}
            >
              Set: {REPORT_STATUS_META[status].label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
