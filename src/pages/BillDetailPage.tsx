import {useEffect, useMemo, useState} from 'react';
import {STATUS_TONES} from '../data/billSchema';
import {findBriefingMentionsForBill, loadBills} from '../lib/billStore';
import {loadBriefings} from '../lib/briefingStore';
import {Link} from '../lib/router';
import {VerificationBadge} from '../components/briefing/StatusBadge';
import {Breadcrumbs} from '../components/platform/Breadcrumbs';
import {EvidenceTag} from '../components/platform/EvidenceTag';

export function BillDetailPage({billId}: {billId: string}) {
  const [billMap, setBillMap] = useState(() => loadBills());
  const [briefings, setBriefings] = useState(() => loadBriefings());

  useEffect(() => {
    const refreshBills = () => setBillMap(loadBills());
    const refreshBriefings = () => setBriefings(loadBriefings());
    window.addEventListener('loklekha:bills-updated', refreshBills);
    window.addEventListener('loklekha:briefings-updated', refreshBriefings);
    return () => {
      window.removeEventListener('loklekha:bills-updated', refreshBills);
      window.removeEventListener('loklekha:briefings-updated', refreshBriefings);
    };
  }, []);

  const bill = billMap[billId];
  const mentions = useMemo(
    () => (bill ? findBriefingMentionsForBill(bill.officialTitle, briefings) : []),
    [bill, briefings],
  );

  if (!bill) {
    return (
      <section className="max-w-[60ch] py-10">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Bill Tracker', to: '/bills'},
            {label: 'Record Not Found'},
          ]}
        />
        <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.14em] text-[#B85D16]">
          Bill Record Unavailable
        </p>
        <h1 className="mt-2 font-serif text-[2.2rem] font-medium text-[#1D1814]">
          No verified bill matches “{billId}”.
        </h1>
        <p className="mt-3 text-[0.94rem] leading-[1.68] text-[#594E43]">
          LokLekha never manufactures legislative records. Return to the Bill Tracker or add a
          verified bill record through the Bill Review Console.
        </p>
        <div className="mt-6 flex flex-wrap gap-4 font-mono text-[0.68rem] uppercase">
          <Link to="/bills" className="text-[#1A365D] underline underline-offset-4">
            ← Back to Bill Tracker
          </Link>
          <Link to="/bills/review" className="text-[#22543D] underline underline-offset-4">
            Open Review Console →
          </Link>
        </div>
      </section>
    );
  }

  const orderedTimeline = [...bill.timeline].sort((a, b) => a.date.localeCompare(b.date));
  const findDoc = (id: string) => bill.documents.find((d) => d.id === id);

  return (
    <div className="space-y-12">
      {/* A. Bill Overview */}
      <header className="border-b border-[#DDD2BF] pb-8">
        <Breadcrumbs
          items={[
            {label: 'Today', to: '/today'},
            {label: 'Bill Tracker', to: '/bills'},
            {label: bill.shortTitle ?? bill.officialTitle},
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-sm border px-2.5 py-0.5 font-mono text-[0.64rem] font-medium uppercase tracking-[0.08em] ${STATUS_TONES[bill.currentStatus]}`}
          >
            {bill.currentStatus}
          </span>
          <span className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2 py-0.5 font-mono text-[0.62rem] uppercase text-[#594E43]">
            {bill.category}
          </span>
          <VerificationBadge status={bill.verificationStatus} />
          {bill.publicationStatus !== 'published' && (
            <span className="rounded-sm border border-[#B85D16]/35 bg-[#B85D16]/8 px-2 py-0.5 font-mono text-[0.6rem] uppercase text-[#8C450E]">
              {bill.publicationStatus.replace('_', ' ')}
            </span>
          )}
        </div>

        <h1 className="mt-3 font-serif text-[clamp(2rem,4vw,3.1rem)] font-medium leading-[1.1] text-[#1D1814]">
          {bill.officialTitle}
        </h1>

        {bill.plainSummary && (
          <p className="mt-4 max-w-[70ch] text-[1rem] leading-[1.7] text-[#594E43]">
            {bill.plainSummary}
          </p>
        )}

        <dl className="mt-7 grid gap-5 border-t border-[#EAE1D2] pt-6 text-[0.88rem] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Bill Number
            </dt>
            <dd className="mt-1 font-mono text-[#1D1814]">
              {bill.billNumber || 'Not verified'}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Introducing House
            </dt>
            <dd className="mt-1 font-medium text-[#1D1814]">{bill.introducingHouse}</dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Introducing Member
            </dt>
            <dd className="mt-1 text-[#1D1814]">{bill.introducingMember || 'Not verified'}</dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Concerned Ministry
            </dt>
            <dd className="mt-1 text-[#1D1814]">{bill.ministry || 'Not specified'}</dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Introduction Date
            </dt>
            <dd className="mt-1 font-mono text-[#1D1814]">{bill.introductionDate}</dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Latest Development
            </dt>
            <dd className="mt-1 text-[#594E43]">
              {bill.latestDevelopment || 'No subsequent event verified'}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Assent / Act Ref
            </dt>
            <dd className="mt-1 font-mono text-[0.78rem] text-[#1D1814]">
              {bill.actNumber || bill.gazetteNotificationRef || 'Not an Act (or unverified)'}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[#6F6254]">
              Official Bill Document
            </dt>
            <dd className="mt-1">
              {bill.fullTextUrl ? (
                <a
                  href={bill.fullTextUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[0.74rem] text-[#1A365D] underline underline-offset-4"
                >
                  Open PDF / Portal ↗
                </a>
              ) : (
                <span className="text-[#6F6254]">Not linked</span>
              )}
            </dd>
          </div>
        </dl>
      </header>

      {/* C. Central Visual Element — Legislative Journey Timeline */}
      <section aria-labelledby="journey-heading">
        <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
          Chronological Record
        </p>
        <h2 id="journey-heading" className="mt-1.5 font-serif text-[2rem] font-medium text-[#1D1814]">
          Legislative Journey
        </h2>
        <p className="mt-2 max-w-[68ch] text-[0.9rem] text-[#594E43]">
          Built strictly from verified events recorded for this bill. Unoccurred or unverified
          stages are never fabricated or forced into a fixed sequence.
        </p>

        {orderedTimeline.length === 0 ? (
          <p className="mt-5 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-5 text-[0.9rem] text-[#594E43]">
            No verified legislative timeline events have been attached yet.
          </p>
        ) : (
          <ol className="mt-7 space-y-0 border-l-2 border-[#C99A45]/60 pl-6">
            {orderedTimeline.map((ev) => (
              <li key={ev.id} className="relative pb-8 last:pb-0">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[31px] top-1 size-3 rounded-full border-2 border-[#FBF8F3] ${
                    ev.isCompleted ? 'bg-[#22543D]' : 'bg-[#C99A45]'
                  }`}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.72rem] font-medium text-[#1D1814]">
                    {ev.date}
                  </span>
                  <span className="text-[#BFB097]">·</span>
                  <span className="font-mono text-[0.64rem] uppercase text-[#1A365D]">
                    {ev.house}
                  </span>
                  <span
                    className={`rounded-sm border px-2 py-0.5 font-mono text-[0.58rem] uppercase ${STATUS_TONES[ev.statusTag]}`}
                  >
                    {ev.statusTag}
                  </span>
                  <VerificationBadge status={ev.verificationStatus} />
                </div>
                <h3 className="mt-1.5 font-serif text-[1.38rem] font-medium text-[#1D1814]">
                  {ev.stageLabel}
                </h3>
                <p className="mt-1 max-w-[68ch] text-[0.9rem] leading-[1.6] text-[#594E43]">
                  {ev.description}
                </p>
                {ev.sourceIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-3 font-mono text-[0.64rem]">
                    {ev.sourceIds.map((sid) => {
                      const doc = findDoc(sid);
                      if (!doc) return null;
                      return (
                        <a
                          key={sid}
                          href={doc.documentUrl || '#'}
                          target={doc.documentUrl ? '_blank' : undefined}
                          rel={doc.documentUrl ? 'noreferrer' : undefined}
                          className="text-[#1A365D] underline underline-offset-4"
                        >
                          {doc.title} ({doc.versionLabel}) ↗
                        </a>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* B. Explain the Bill */}
      <section aria-labelledby="explain-heading" className="border-t border-[#DDD2BF] pt-10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="explain-heading" className="font-serif text-[1.9rem] font-medium text-[#1D1814]">
            Explain the Bill
          </h2>
          <VerificationBadge status={bill.explanation.verificationStatus} />
          {bill.explanation.aiAssisted && <EvidenceTag type="AI-Assisted" />}
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {[
            ['What is this bill about?', bill.explanation.whatItIsAbout],
            ['Why was it introduced?', bill.explanation.whyIntroduced],
            ['What problem does it seek to address?', bill.explanation.problemAddressed],
            ['What changes does it propose?', bill.explanation.proposedChanges],
            ['Which existing laws or provisions does it affect?', bill.explanation.lawsAffected],
            ['Who could be affected?', bill.explanation.whoCouldBeAffected],
            ['What are its main provisions?', bill.explanation.mainProvisions],
            ['What are its potential implications?', bill.explanation.potentialImplications],
          ].map(([label, val]) => (
            <div key={label} className="border-t border-[#EAE1D2] pt-3">
              <h3 className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#6F6254]">
                {label}
              </h3>
              <p className="mt-1.5 text-[0.92rem] leading-[1.64] text-[#1D1814]">
                {val || 'Not yet verified from the original bill text.'}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-5 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-5 md:grid-cols-2">
          <div>
            <EvidenceTag type="Government Claim" />
            <h3 className="mt-2 font-mono text-[0.64rem] uppercase text-[#594E43]">
              Bill’s Stated Objectives
            </h3>
            <p className="mt-1.5 text-[0.9rem] leading-[1.6] text-[#1D1814]">
              {bill.explanation.statedObjectives || 'Refer to the Statement of Objects and Reasons.'}
            </p>
          </div>
          <div className="border-t border-[#DDD2BF] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
            <EvidenceTag type="LokLekha Analysis" />
            <h3 className="mt-2 font-mono text-[0.64rem] uppercase text-[#594E43]">
              LokLekha Analysis
            </h3>
            <p className="mt-1.5 text-[0.9rem] leading-[1.6] text-[#594E43]">
              {bill.explanation.loklekhaAnalysis || 'No reviewer-approved analysis added yet.'}
            </p>
          </div>
        </div>
      </section>

      {/* D. Original Bill & Documents (Versioned) */}
      <section aria-labelledby="docs-heading" className="border-t border-[#DDD2BF] pt-10">
        <h2 id="docs-heading" className="font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Original Bill & Documents ({bill.documents.length})
        </h2>
        <p className="mt-1.5 text-[0.88rem] text-[#594E43]">
          Distinguishes the original version as introduced from later amended versions, committee
          reports, and official Acts.
        </p>

        {bill.documents.length === 0 ? (
          <p className="mt-4 text-[0.9rem] text-[#6F6254]">No bill documents attached yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[0.85rem]">
              <thead>
                <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[#594E43]">
                  <th className="px-4 py-3">Document & Kind</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Institution / Date</th>
                  <th className="px-4 py-3">Status / Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE1D2]">
                {bill.documents.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-4 py-3.5">
                      <a
                        href={doc.documentUrl || '#'}
                        target={doc.documentUrl ? '_blank' : undefined}
                        rel={doc.documentUrl ? 'noreferrer' : undefined}
                        className="font-medium text-[#1A365D] underline underline-offset-4"
                      >
                        {doc.title} ↗
                      </a>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="font-mono text-[0.62rem] text-[#6F6254]">{doc.kind}</span>
                        {doc.isAmendedVersion && (
                          <span className="rounded-sm border border-[#B85D16]/35 px-1 font-mono text-[0.58rem] text-[#8C450E]">
                            Amended Version
                          </span>
                        )}
                        {!doc.isOfficial && <EvidenceTag type="Independent Research" />}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[0.74rem] text-[#1D1814]">
                      {doc.versionLabel}
                    </td>
                    <td className="px-4 py-3.5 text-[#594E43]">
                      <div>{doc.institution}</div>
                      <div className="font-mono text-[0.68rem] text-[#6F6254]">
                        {doc.publicationDate || 'Pub. date unspecified'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <VerificationBadge status={doc.verificationStatus} />
                      <div className="mt-1 font-mono text-[0.64rem] text-[#6F6254]">
                        {doc.sha256.slice(0, 12)}…
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* E. Parliamentary Discussions */}
      <section aria-labelledby="bill-disc-heading" className="border-t border-[#DDD2BF] pt-10">
        <h2 id="bill-disc-heading" className="font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Parliamentary Discussions
        </h2>
        {bill.discussions.length === 0 && mentions.length === 0 ? (
          <p className="mt-4 text-[0.9rem] text-[#6F6254]">
            No verified parliamentary discussions linked to this bill yet. Explore{' '}
            <Link to="/parliament/debates" className="text-[#1A365D] underline underline-offset-4">
              Parliament Explorer → Debates
            </Link>
            .
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {bill.discussions.map((d) => (
              <article key={d.id} className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
                <div className="font-mono text-[0.64rem] uppercase text-[#1A365D]">
                  {d.house} · {d.date}
                </div>
                <p className="mt-2 text-[0.92rem] text-[#1D1814]">{d.summary}</p>
                {d.ministerialResponse && (
                  <p className="mt-2 text-[0.86rem] text-[#594E43]">
                    <strong>Ministerial response:</strong> {d.ministerialResponse}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-4 font-mono text-[0.64rem]">
                  {d.briefingDate && (
                    <Link
                      to={`/today/parliament?date=${d.briefingDate}`}
                      className="text-[#22543D] underline underline-offset-4"
                    >
                      Daily Briefing ({d.briefingDate}) →
                    </Link>
                  )}
                  <Link to="/parliament/debates" className="text-[#1A365D] underline underline-offset-4">
                    Parliament Explorer →
                  </Link>
                </div>
              </article>
            ))}
            {mentions.map((m, idx) => (
              <article key={`${m.date}-${idx}`} className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/60 p-4">
                <div className="font-mono text-[0.64rem] uppercase text-[#594E43]">
                  Linked from Daily Briefing · {m.house} · {m.date} · {m.stage}
                </div>
                <p className="mt-1.5 text-[0.88rem] text-[#1D1814]">{m.activity}</p>
                <Link
                  to={`/today/parliament?date=${m.date}`}
                  className="mt-2 inline-block font-mono text-[0.64rem] text-[#22543D] underline underline-offset-4"
                >
                  Open Daily Briefing ({m.date}) →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* F. Committee Examination */}
      <section aria-labelledby="committee-heading" className="border-t border-[#DDD2BF] pt-10">
        <h2 id="committee-heading" className="font-serif text-[1.9rem] font-medium text-[#1D1814]">
          Committee Examination
        </h2>
        <p className="mt-1 text-[0.86rem] text-[#594E43]">
          Committee recommendations are advisory — they are never enacted law unless adopted by
          Parliament.
        </p>
        {bill.committees.length === 0 ? (
          <p className="mt-4 text-[0.9rem] text-[#6F6254]">
            No committee referral or report recorded for this bill.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {bill.committees.map((c) => (
              <article key={c.id} className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-[1.38rem] font-medium text-[#1D1814]">
                    {c.committeeName}
                  </h3>
                  <span className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2 py-0.5 font-mono text-[0.6rem] uppercase text-[#594E43]">
                    {c.acceptanceStatus}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[0.68rem] text-[#6F6254]">
                  Referred: {c.referralDate}
                  {c.reportDate ? ` · Report: ${c.reportDate}` : ''}
                </p>
                <p className="mt-3 text-[0.9rem] text-[#1D1814]">{c.recommendations}</p>
                {c.governmentResponse && (
                  <p className="mt-2 text-[0.86rem] text-[#594E43]">
                    <strong>Government response:</strong> {c.governmentResponse}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* G. What Changes for Citizens? */}
      <section
        aria-labelledby="citizens-heading"
        className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/75 p-6 sm:p-8"
      >
        <h2 id="citizens-heading" className="font-serif text-[1.9rem] font-medium text-[#1D1814]">
          What Changes for Citizens?
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2 text-[0.9rem]">
          {[
            ['What the bill explicitly says', bill.implications.explicitTextNote],
            ['What LokLekha interprets', bill.implications.interpretationNote],
            ['What remains uncertain', bill.implications.uncertaintiesNote],
            ['Depends on future rules / implementation', bill.implications.futureRulesNote],
          ].map(([label, text]) => (
            <div key={label} className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-4">
              <h3 className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#594E43]">
                {label}
              </h3>
              <p className="mt-1.5 leading-[1.6] text-[#1D1814]">
                {text || 'Pending verified assessment against the official bill text.'}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
