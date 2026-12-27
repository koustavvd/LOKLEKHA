import {useCallback, useEffect, useState} from 'react';
import {
  type OpsStatusResponse,
  fetchOpsStatus,
  reviewBillDecision,
  reviewBriefingDecision,
  triggerSync,
} from '../lib/apiClient';
import {hydrateBillsFromApi} from '../lib/billStore';
import {hydrateBriefingsFromApi} from '../lib/briefingStore';
import {Link} from '../lib/router';
import {PageHeader} from '../components/platform/PageHeader';

function fmtTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusPillClass(status: string): string {
  if (status === 'success' || status === 'published') return 'border-[#22543D]/35 bg-[#22543D]/10 text-[#1D4733]';
  if (status === 'running') return 'border-[#1A365D]/35 bg-[#1A365D]/10 text-[#1A365D]';
  if (status === 'partial') return 'border-[#8F641B]/35 bg-[#C99A45]/12 text-[#6D4B13]';
  if (status === 'failed') return 'border-[#8B2635]/35 bg-[#8B2635]/10 text-[#7A1E2C]';
  return 'border-[#DDD2BF] bg-[#F3EDE2] text-[#594E43]';
}

export function DataOpsPage() {
  const [data, setData] = useState<OpsStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await fetchOpsStatus();
      setData(s);
      setError(null);
    } catch (e) {
      setError(
        `Backend API unavailable (${e instanceof Error ? e.message : 'network error'}). Run "npm run server" on port 3007.`,
      );
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      void load();
    }, 5000);
    return () => window.clearInterval(id);
  }, [load]);

  const handleSync = async (sourceKey: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const r = await triggerSync(sourceKey);
      if (r.error) setNotice(`Sync refused: ${r.error}`);
      else setNotice(`Started sync for "${r.started}". Telemetry refreshes every 5s.`);
      await load();
    } catch (e) {
      setNotice(`Failed to trigger sync: ${e instanceof Error ? e.message : 'error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBriefingReview = async (date: string, decision: 'approve' | 'reject') => {
    await reviewBriefingDecision(date, decision);
    await hydrateBriefingsFromApi();
    await load();
    setNotice(`Briefing ${date} marked ${decision === 'approve' ? 'published' : 'flagged'}.`);
  };

  const handleBillReview = async (id: string, decision: 'approve' | 'reject') => {
    await reviewBillDecision(id, decision);
    await hydrateBillsFromApi();
    await load();
    setNotice(`Bill ${id} marked ${decision === 'approve' ? 'published' : 'flagged'}.`);
  };

  const counts = data?.counts;

  return (
    <div className="space-y-12">
      <div>
        <PageHeader
          breadcrumbs={[{label: 'Today', to: '/'}, {label: 'Data Operations'}]}
          eyebrow="Operations · Live SQLite Ingestion"
          title="Data Operations Console"
          description="Monitor connected parliamentary sources, sync runs, exact database counts, errors, and human publication review queues. No secrets or API keys are exposed."
          accent="#1A365D"
          meta={data?.syncing ? `Sync running: ${data.syncing}` : 'Backend SQLite Ready'}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || Boolean(data?.syncing)}
            onClick={() => void handleSync('all')}
            className="rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.66rem] font-medium uppercase tracking-[0.12em] text-[#FBF8F3] hover:bg-[#132948] disabled:opacity-50"
          >
            {data?.syncing === 'all' ? 'Full Sync Running…' : 'Run Full Sync'}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3.5 py-2 font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#1D1814] hover:border-[#1A365D]/40"
          >
            Refresh Telemetry
          </button>
          <Link
            to="/today/parliament/admin"
            className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#1A365D] underline underline-offset-4"
          >
            Briefing Review Console →
          </Link>
          <Link
            to="/bills/review"
            className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-[#1A365D] underline underline-offset-4"
          >
            Bill Review Console →
          </Link>
        </div>

        {notice && (
          <p className="mt-4 rounded-sm border border-[#1A365D]/25 bg-[#1A365D]/8 px-3.5 py-2 font-mono text-[0.68rem] text-[#1A365D]">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-sm border border-[#8B2635]/35 bg-[#8B2635]/10 px-3.5 py-2.5 text-[0.86rem] text-[#7A1E2C]">
            {error}
          </p>
        )}
      </div>

      {/* Exact SQLite Counts */}
      {counts && (
        <section aria-labelledby="counts-heading" className="space-y-4">
          <h2 id="counts-heading" className="font-serif text-[1.5rem] font-medium text-[#1D1814]">
            Live Database Record Counts
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['Sessions', counts.sessions],
              ['Sitting Dates', counts.sittingDates],
              ['Bills (Total)', counts.bills],
              ['Bills (Official eLib)', counts.billsOfficial],
              ['Bills (PRS Sec.)', counts.billsPrs],
              ['Questions & Answers', counts.questions],
              ['Debates & Bulletins', counts.debates],
              ['Committee Reports', counts.committeeReports],
              ['Enacted Acts (IC)', counts.enactedActs],
              ['Briefing Drafts', counts.briefings],
              ['Source Documents', counts.sources],
              ['Sync Runs', counts.syncRuns],
              ['Sync Errors', counts.syncErrors],
            ].map(([label, val]) => (
              <div key={label} className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/70 p-3.5">
                <p className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
                  {label}
                </p>
                <p className="mt-1 font-serif text-[1.75rem] font-semibold leading-none tabular-nums text-[#1D1814]">
                  {val}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Connected Sources */}
      {data && (
        <section aria-labelledby="sources-heading" className="space-y-4">
          <h2 id="sources-heading" className="font-serif text-[1.5rem] font-medium text-[#1D1814]">
            Connected Data Sources
          </h2>
          <div className="overflow-x-auto rounded-sm border border-[#DDD2BF]">
            <table className="w-full text-left text-[0.82rem]">
              <thead className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#594E43]">
                <tr>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Last Success</th>
                  <th className="px-3 py-2.5">Counts (I / U / S)</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE1D2] bg-[#FBF8F3]">
                {data.sources.map((src) => (
                  <tr key={src.source_key}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#1D1814]">{src.name}</div>
                      <div className="mt-0.5 font-mono text-[0.62rem] text-[#6F6254]">
                        {src.endpoint}
                      </div>
                      {src.coverage_note && (
                        <div className="mt-1 text-[0.76rem] text-[#594E43]">{src.coverage_note}</div>
                      )}
                      {src.last_error && (
                        <div className="mt-1 font-mono text-[0.62rem] text-[#7A1E2C]">
                          Last error: {src.last_error}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-[0.6rem] uppercase">
                      <span
                        className={`rounded-sm border px-2 py-0.5 ${
                          src.is_official
                            ? 'border-[#1A365D]/30 bg-[#1A365D]/8 text-[#1A365D]'
                            : 'border-[#B85D16]/35 bg-[#B85D16]/8 text-[#8C450E]'
                        }`}
                      >
                        {src.is_official ? 'Official' : 'Secondary'}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[0.6rem] uppercase">
                      <span className={`rounded-sm border px-2 py-0.5 ${statusPillClass(src.status)}`}>
                        {src.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[0.66rem] text-[#594E43]">
                      {fmtTime(src.last_success_at)}
                    </td>
                    <td className="px-3 py-3 font-mono text-[0.68rem] tabular-nums text-[#1D1814]">
                      {src.total_imported} / {src.total_updated} / {src.total_skipped}
                    </td>
                    <td className="px-3 py-3">
                      {src.source_key !== 'rajya_sabha_portal' ? (
                        <button
                          type="button"
                          disabled={busy || Boolean(data.syncing)}
                          onClick={() => void handleSync(src.source_key)}
                          className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.08em] text-[#1A365D] hover:border-[#1A365D]/40 disabled:opacity-50"
                        >
                          Sync
                        </button>
                      ) : (
                        <span className="font-mono text-[0.6rem] uppercase text-[#6F6254]">
                          Manual / curl
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pending Review Queue */}
      {data && (
        <section className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
              Pending Briefing Drafts ({data.pendingBriefings.length})
            </h2>
            <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
              {data.pendingBriefings.length === 0 ? (
                <p className="p-4 text-[0.84rem] text-[#594E43]">All generated briefings reviewed.</p>
              ) : (
                data.pendingBriefings.slice(0, 10).map((b) => (
                  <div key={b.date_iso} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <div className="font-mono text-[0.72rem] font-medium text-[#1D1814]">
                        {b.date_iso} · {b.session_name}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[0.78rem] text-[#594E43]">{b.summary}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleBriefingReview(b.date_iso, 'approve')}
                        className="rounded-sm border border-[#22543D]/40 bg-[#22543D]/10 px-2.5 py-1 font-mono text-[0.58rem] uppercase text-[#1D4733]"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBriefingReview(b.date_iso, 'reject')}
                        className="rounded-sm border border-[#8B2635]/35 bg-[#8B2635]/8 px-2.5 py-1 font-mono text-[0.58rem] uppercase text-[#7A1E2C]"
                      >
                        Flag
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
              Pending Bill Records (latest {data.pendingBills.length})
            </h2>
            <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
              {data.pendingBills.length === 0 ? (
                <p className="p-4 text-[0.84rem] text-[#594E43]">No pending bill records.</p>
              ) : (
                data.pendingBills.slice(0, 10).map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <Link
                        to={`/bills/${b.id}`}
                        className="text-[0.86rem] font-medium text-[#1A365D] hover:underline"
                      >
                        {b.official_title}
                      </Link>
                      <div className="mt-0.5 font-mono text-[0.6rem] uppercase text-[#6F6254]">
                        {b.introducing_house} · {b.current_status} · {b.data_origin}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleBillReview(b.id, 'approve')}
                        className="rounded-sm border border-[#22543D]/40 bg-[#22543D]/10 px-2.5 py-1 font-mono text-[0.58rem] uppercase text-[#1D4733]"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBillReview(b.id, 'reject')}
                        className="rounded-sm border border-[#8B2635]/35 bg-[#8B2635]/8 px-2.5 py-1 font-mono text-[0.58rem] uppercase text-[#7A1E2C]"
                      >
                        Flag
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* Sync Runs Log & Errors */}
      {data && (
        <section className="space-y-4">
          <h2 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">
            Recent Sync Runs &amp; Errors
          </h2>
          <div className="overflow-x-auto rounded-sm border border-[#DDD2BF]">
            <table className="w-full text-left text-[0.78rem]">
              <thead className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#594E43]">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Started</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Imported</th>
                  <th className="px-3 py-2">Updated</th>
                  <th className="px-3 py-2">Skipped</th>
                  <th className="px-3 py-2">Errors</th>
                  <th className="px-3 py-2">Checkpoint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE1D2] bg-[#FBF8F3] font-mono text-[0.68rem]">
                {data.runs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 tabular-nums">{r.id}</td>
                    <td className="px-3 py-2">{r.source_key}</td>
                    <td className="px-3 py-2">{fmtTime(r.started_at)}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-sm border px-1.5 py-0.5 text-[0.58rem] uppercase ${statusPillClass(r.status)}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{r.imported_count}</td>
                    <td className="px-3 py-2 tabular-nums">{r.updated_count}</td>
                    <td className="px-3 py-2 tabular-nums">{r.skipped_count}</td>
                    <td className="px-3 py-2 tabular-nums">{r.error_count}</td>
                    <td className="px-3 py-2 text-[#594E43]">{r.checkpoint || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.errors.length > 0 && (
            <div className="space-y-2 rounded-sm border border-[#8B2635]/30 bg-[#8B2635]/6 p-4">
              <p className="font-mono text-[0.64rem] font-medium uppercase tracking-[0.1em] text-[#7A1E2C]">
                Recorded Sync Errors ({data.errors.length})
              </p>
              <ul className="space-y-1 font-mono text-[0.66rem] text-[#594E43]">
                {data.errors.slice(0, 12).map((e) => (
                  <li key={e.id}>
                    [{e.source_key}] {e.error_message} — {e.target_url}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
