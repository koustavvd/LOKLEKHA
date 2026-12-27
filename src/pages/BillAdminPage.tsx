import {type ChangeEvent, useMemo, useState} from 'react';
import {
  BILL_CATEGORIES,
  type BillCategory,
  type BillDocKind,
  type BillDocumentEntry,
  type BillRecord,
  type BillTimelineEvent,
  LEGISLATIVE_STATUSES,
  type LegislativeStatus,
  STATUS_TONES,
  createEmptyBill,
} from '../data/billSchema';
import type {House} from '../data/briefingSchema';
import {
  exportBillsJson,
  loadBills,
  parseImportedBills,
  saveBills,
  slugifyBillId,
  validateBillForPublish,
} from '../lib/billStore';
import {computeSha256} from '../lib/documentIngestion';
import {Link} from '../lib/router';
import {VerificationBadge} from '../components/briefing/StatusBadge';
import {Breadcrumbs} from '../components/platform/Breadcrumbs';

const SESSION_AUTH_KEY = 'loklekha.admin.unlocked';
const DOC_KINDS: BillDocKind[] = [
  'Original Bill (As Introduced)',
  'Statement of Objects and Reasons',
  'Financial / Delegated Legislation Memorandum',
  'List of Amendments',
  'Bill (As Passed by One House)',
  'Bill (As Passed by Both Houses)',
  'Committee Report',
  'Debate Record',
  'Government Response',
  'Official Act / Gazette Publication',
  'Secondary Research Brief',
];

export function BillAdminPage() {
  const [unlocked, setUnlocked] = useState(
    () => window.sessionStorage.getItem(SESSION_AUTH_KEY) === '1',
  );
  const [passphrase, setPassphrase] = useState('');
  const [reviewer, setReviewer] = useState('Editorial Reviewer');
  const [authErr, setAuthErr] = useState('');

  const [billMap, setBillMap] = useState(() => loadBills());
  const [activeId, setActiveId] = useState<string>('');
  const [draft, setDraft] = useState<BillRecord>(() => createEmptyBill('new-bill'));
  const [feedback, setFeedback] = useState<{tone: 'ok' | 'warn' | 'err'; text: string} | null>(null);

  // Add Document state
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docKind, setDocKind] = useState<BillDocKind>('Original Bill (As Introduced)');
  const [docVersion, setDocVersion] = useState('v1 (As Introduced)');
  const [docInstitution, setDocInstitution] = useState('Digital Sansad');
  const [docPubDate, setDocPubDate] = useState('');

  // Add Timeline Event state
  const [evDate, setEvDate] = useState('');
  const [evStage, setEvStage] = useState('');
  const [evHouse, setEvHouse] = useState<House | 'Parliament / President' | 'Gazette'>('Lok Sabha');
  const [evStatus, setEvStatus] = useState<LegislativeStatus>('Discussed');
  const [evDesc, setEvDesc] = useState('');
  const [evSourceId, setEvSourceId] = useState('');

  const savedBills = useMemo(() => Object.values(billMap), [billMap]);
  const publishIssues = useMemo(() => validateBillForPublish(draft), [draft]);

  const unlock = () => {
    if (passphrase.trim().length < 6) {
      setAuthErr('Enter at least 6 characters (local session gate).');
      return;
    }
    window.sessionStorage.setItem(SESSION_AUTH_KEY, '1');
    setAuthErr('');
    setUnlocked(true);
  };

  const selectBill = (id: string) => {
    const found = billMap[id];
    if (!found) return;
    setActiveId(id);
    setDraft(found);
    setFeedback(null);
  };

  const persistDraft = (next: BillRecord, action: string, detail: string) => {
    const stableId = activeId || slugifyBillId(next.officialTitle);
    const now = new Date().toISOString();
    const record: BillRecord = {
      ...next,
      id: stableId,
      introductionYear: Number(next.introductionDate.slice(0, 4)) || new Date().getFullYear(),
      lastUpdatedAt: now,
      statusHistory: [
        {
          id: `bsh_${Date.now().toString(36)}`,
          timestamp: now,
          actor: reviewer,
          action,
          detail,
          statusAfter: next.currentStatus,
        },
        ...next.statusHistory,
      ],
    };
    const nextMap = {...billMap, [stableId]: record};
    saveBills(nextMap);
    setBillMap(nextMap);
    setActiveId(stableId);
    setDraft(record);
    return record;
  };

  const handleSaveBill = () => {
    if (!draft.officialTitle.trim()) {
      setFeedback({tone: 'err', text: 'Enter the official bill title first.'});
      return;
    }
    const saved = persistDraft(draft, 'Bill record saved', `Saved "${draft.officialTitle}".`);
    setFeedback({tone: 'ok', text: `Saved bill record "${saved.officialTitle}" (/bills/${saved.id}).`});
  };

  const handleAddDocument = async () => {
    if (!docTitle.trim() || !docUrl.trim()) {
      setFeedback({tone: 'err', text: 'Provide document title and official URL.'});
      return;
    }
    const sha256 = await computeSha256(`${docTitle}|${docUrl}|${docVersion}|${docPubDate}`);
    if (draft.documents.some((d) => d.sha256 === sha256)) {
      setFeedback({tone: 'warn', text: 'Duplicate document version detected (matching SHA-256).' });
      return;
    }
    const newDoc: BillDocumentEntry = {
      id: `bdoc_${Date.now().toString(36)}`,
      kind: docKind,
      title: docTitle.trim(),
      institution: docInstitution.trim() || 'Official Source',
      versionLabel: docVersion.trim() || 'v1',
      publicationDate: docPubDate || null,
      documentUrl: docUrl.trim(),
      sha256,
      retrievedAt: new Date().toISOString(),
      isAmendedVersion:
        docKind === 'List of Amendments' ||
        docKind === 'Bill (As Passed by One House)' ||
        docKind === 'Bill (As Passed by Both Houses)',
      isOfficial: docKind !== 'Secondary Research Brief',
      verificationStatus: 'unverified',
    };
    persistDraft(
      {...draft, documents: [...draft.documents, newDoc]},
      'Document attached',
      `${newDoc.title} (${newDoc.versionLabel})`,
    );
    setDocTitle('');
    setDocUrl('');
    setFeedback({tone: 'ok', text: `Attached "${newDoc.title}" (${sha256.slice(0, 12)}…).`});
  };

  const handleVerifyDoc = (docId: string) => {
    persistDraft(
      {
        ...draft,
        documents: draft.documents.map((d) =>
          d.id === docId ? {...d, verificationStatus: 'verified'} : d,
        ),
      },
      'Document verified',
      `Marked ${docId} verified.`,
    );
  };

  const handleAddTimelineEvent = () => {
    if (!evDate || !evStage.trim() || !evSourceId) {
      setFeedback({
        tone: 'err',
        text: 'Timeline event requires date, stage label, and an attached source document.',
      });
      return;
    }
    const event: BillTimelineEvent = {
      id: `bev_${Date.now().toString(36)}`,
      date: evDate,
      house: evHouse,
      stageLabel: evStage.trim(),
      statusTag: evStatus,
      description: evDesc.trim(),
      isCompleted: evStatus !== 'Scheduled' && evStatus !== 'Proposed',
      sourceIds: [evSourceId],
      verificationStatus: 'unverified',
    };
    persistDraft(
      {...draft, timeline: [...draft.timeline, event]},
      'Timeline event added',
      `${event.stageLabel} (${event.date})`,
    );
    setEvStage('');
    setEvDesc('');
    setFeedback({tone: 'ok', text: `Added timeline event "${event.stageLabel}" (unverified).`});
  };

  const handlePublish = () => {
    if (publishIssues.length > 0) {
      setFeedback({tone: 'err', text: `Cannot publish: ${publishIssues[0]}`});
      return;
    }
    const saved = persistDraft(
      {...draft, publicationStatus: 'published', verificationStatus: 'verified'},
      'Bill published',
      `Approved and published by ${reviewer}.`,
    );
    setFeedback({tone: 'ok', text: `Published "${saved.officialTitle}" at /bills/${saved.id}.`});
  };

  const handleExport = () => {
    const blob = new Blob([exportBillsJson(billMap)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loklekha-bills.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = parseImportedBills(await file.text());
      const merged = {...billMap, ...imported};
      saveBills(merged);
      setBillMap(merged);
      setFeedback({tone: 'ok', text: `Imported ${Object.keys(imported).length} bill record(s).`});
    } catch (err) {
      setFeedback({tone: 'err', text: err instanceof Error ? err.message : 'Invalid JSON.'});
    }
  };

  if (!unlocked) {
    return (
      <div className="max-w-[540px] py-6">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Bill Tracker', to: '/bills'},
            {label: 'Review Console'},
          ]}
        />
        <h1 className="font-serif text-[2.2rem] font-medium text-[#1D1814]">
          Bill Review Console
        </h1>
        <p className="mt-2 text-[0.92rem] text-[#594E43]">
          All bill classifications, timelines, and legal statuses require reviewer verification
          against official documents before publication.
        </p>
        <div className="mt-5 rounded-sm border border-[#8F641B]/30 bg-[#C99A45]/10 p-4 text-[0.82rem] text-[#6D4B13]">
          <strong>Local Prototype Gate:</strong> Shares the session passphrase with the Daily
          Briefing console (`sessionStorage` + `localStorage`). Production requires server-side
          auth (Supabase Auth + RLS).
        </div>
        <div className="mt-5 space-y-3">
          <input
            type="text"
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            placeholder="Reviewer name"
            className="w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-2 text-[0.9rem]"
          />
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && unlock()}
            placeholder="Passphrase (min 6 chars)"
            className="w-full rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-2 text-[0.9rem]"
          />
          {authErr && <p className="text-[0.84rem] text-[#7A1E2C]">{authErr}</p>}
          <button
            type="button"
            onClick={unlock}
            className="rounded-sm bg-[#1A365D] px-5 py-2 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[#FBF8F3]"
          >
            Enter Bill Review Console
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-9">
      <header className="border-b border-[#DDD2BF] pb-6">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Bill Tracker', to: '/bills'},
            {label: 'Review Console'},
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-serif text-[2.1rem] font-medium text-[#1D1814]">
            Bill Review Console
          </h1>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.64rem] uppercase"
            >
              Export JSON
            </button>
            <label className="cursor-pointer rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.64rem] uppercase">
              Import JSON
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
            <Link
              to="/bills"
              className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-3 py-1.5 font-mono text-[0.64rem] uppercase text-[#1A365D]"
            >
              View /bills →
            </Link>
          </div>
        </div>
      </header>

      {feedback && (
        <div
          role="status"
          className={`rounded-sm border px-4 py-3 text-[0.86rem] ${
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

      {/* Existing Bills switcher */}
      {savedBills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveId('');
              setDraft(createEmptyBill('new-bill'));
            }}
            className="rounded-sm border border-[#1A365D] px-3 py-1 font-mono text-[0.64rem] uppercase text-[#1A365D]"
          >
            + New Bill
          </button>
          {savedBills.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => selectBill(b.id)}
              className={`rounded-sm border px-3 py-1 font-mono text-[0.64rem] ${
                activeId === b.id ? 'border-[#1A365D] bg-[#1A365D] text-[#FBF8F3]' : 'border-[#DDD2BF]'
              }`}
            >
              {b.shortTitle ?? b.officialTitle.slice(0, 36)}
            </button>
          ))}
        </div>
      )}

      {/* Core Bill Metadata */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-[1.45rem] font-medium">1. Bill Metadata & Legal Status</h2>
          <span
            className={`rounded-sm border px-2 py-0.5 font-mono text-[0.6rem] uppercase ${STATUS_TONES[draft.currentStatus]}`}
          >
            {draft.currentStatus}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <input
            type="text"
            value={draft.officialTitle}
            onChange={(e) => setDraft({...draft, officialTitle: e.target.value})}
            placeholder="Official Bill Title"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <input
            type="text"
            value={draft.billNumber}
            onChange={(e) => setDraft({...draft, billNumber: e.target.value})}
            placeholder="Bill Number (e.g., Bill No. XX of 20XX)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <select
            value={draft.category}
            onChange={(e) =>
              setDraft({
                ...draft,
                category: e.target.value as BillCategory,
                isGovernmentBill: e.target.value !== 'Private Members’ Bill',
              })
            }
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          >
            {BILL_CATEGORIES.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category}
              </option>
            ))}
          </select>
          <select
            value={draft.currentStatus}
            onChange={(e) =>
              setDraft({...draft, currentStatus: e.target.value as LegislativeStatus})
            }
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          >
            {LEGISLATIVE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={draft.introducingHouse}
            onChange={(e) => setDraft({...draft, introducingHouse: e.target.value as House})}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          >
            <option value="Lok Sabha">Lok Sabha</option>
            <option value="Rajya Sabha">Rajya Sabha</option>
          </select>
          <input
            type="date"
            value={draft.introductionDate}
            onChange={(e) => setDraft({...draft, introductionDate: e.target.value})}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <input
            type="text"
            value={draft.introducingMember}
            onChange={(e) => setDraft({...draft, introducingMember: e.target.value})}
            placeholder="Introducing Member / Minister"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
          <input
            type="text"
            value={draft.ministry}
            onChange={(e) => setDraft({...draft, ministry: e.target.value})}
            placeholder="Concerned Ministry"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.88rem]"
          />
        </div>
        <textarea
          rows={2}
          value={draft.plainSummary}
          onChange={(e) => setDraft({...draft, plainSummary: e.target.value})}
          placeholder="Short plain-language description (verified from Bill text)…"
          className="w-full rounded-sm border border-[#DDD2BF] p-3 text-[0.88rem]"
        />
        <button
          type="button"
          onClick={handleSaveBill}
          className="rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#FBF8F3]"
        >
          Save Bill Record
        </button>
      </section>

      {/* Attach Versioned Document */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6 space-y-4">
        <h2 className="font-serif text-[1.45rem] font-medium">
          2. Versioned Bill Documents ({draft.documents.length})
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Document title"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <input
            type="url"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
            placeholder="Official URL (sansad.in / indiacode.nic.in / egazette.gov.in)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <select
            value={docKind}
            onChange={(e) => setDocKind(e.target.value as BillDocKind)}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.84rem]"
          >
            {DOC_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={docVersion}
            onChange={(e) => setDocVersion(e.target.value)}
            placeholder="Version label (e.g., v1 As Introduced, Act PDF)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <input
            type="text"
            value={docInstitution}
            onChange={(e) => setDocInstitution(e.target.value)}
            placeholder="Institution"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <input
            type="date"
            value={docPubDate}
            onChange={(e) => setDocPubDate(e.target.value)}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
        </div>
        <button
          type="button"
          onClick={handleAddDocument}
          className="rounded-sm border border-[#1A365D]/40 bg-[#1A365D]/8 px-4 py-2 font-mono text-[0.66rem] uppercase text-[#1A365D]"
        >
          Hash & Attach Document Version
        </button>

        {draft.documents.length > 0 && (
          <ul className="divide-y divide-[#EAE1D2] pt-2">
            {draft.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#1D1814]">{d.title}</span>
                    <VerificationBadge status={d.verificationStatus} />
                  </div>
                  <div className="font-mono text-[0.66rem] text-[#6F6254]">
                    {d.kind} · {d.versionLabel} · {d.sha256.slice(0, 12)}…
                  </div>
                </div>
                {d.verificationStatus !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => handleVerifyDoc(d.id)}
                    className="rounded-sm border border-[#22543D]/40 px-3 py-1 font-mono text-[0.62rem] uppercase text-[#1D4733]"
                  >
                    Verify Document
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Append Verified Timeline Event */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6 space-y-4">
        <h2 className="font-serif text-[1.45rem] font-medium">
          3. Legislative Timeline Events ({draft.timeline.length})
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            type="date"
            value={evDate}
            onChange={(e) => setEvDate(e.target.value)}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <input
            type="text"
            value={evStage}
            onChange={(e) => setEvStage(e.target.value)}
            placeholder="Stage label (e.g., Introduced in Lok Sabha)"
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          />
          <select
            value={evHouse}
            onChange={(e) =>
              setEvHouse(e.target.value as House | 'Parliament / President' | 'Gazette')
            }
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          >
            <option value="Lok Sabha">Lok Sabha</option>
            <option value="Rajya Sabha">Rajya Sabha</option>
            <option value="Parliament / President">Parliament / President</option>
            <option value="Gazette">Gazette</option>
          </select>
          <select
            value={evStatus}
            onChange={(e) => setEvStatus(e.target.value as LegislativeStatus)}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem]"
          >
            {LEGISLATIVE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={evSourceId}
            onChange={(e) => setEvSourceId(e.target.value)}
            className="rounded-sm border border-[#DDD2BF] px-3 py-2 text-[0.86rem] md:col-span-2"
          >
            <option value="">Select attached source document (required)…</option>
            {draft.documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.versionLabel})
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={2}
          value={evDesc}
          onChange={(e) => setEvDesc(e.target.value)}
          placeholder="Brief verified description of what occurred…"
          className="w-full rounded-sm border border-[#DDD2BF] p-3 text-[0.86rem]"
        />
        <button
          type="button"
          onClick={handleAddTimelineEvent}
          className="rounded-sm border border-[#B85D16]/40 bg-[#B85D16]/8 px-4 py-2 font-mono text-[0.66rem] uppercase text-[#8C450E]"
        >
          Append Timeline Event
        </button>
      </section>

      {/* Legal Publish Gate */}
      <section className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-6">
        <h2 className="font-serif text-[1.45rem] font-medium">4. Legal Publication Gate</h2>
        {publishIssues.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[0.84rem] text-[#7A1E2C]">
            {publishIssues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={handlePublish}
          className="mt-5 rounded-sm bg-[#22543D] px-5 py-2.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[#FBF8F3] hover:bg-[#1A4230]"
        >
          Approve & Publish Bill Record
        </button>
      </section>
    </div>
  );
}
