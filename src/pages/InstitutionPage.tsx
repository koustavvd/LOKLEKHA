import {EvidenceTag} from '../components/platform/EvidenceTag';
import {PageHeader} from '../components/platform/PageHeader';
import {Link} from '../lib/router';

export type InstitutionKind = 'about' | 'methodology' | 'sources';

const SOURCE_REGISTRY = [
  {
    domain: 'Parliamentary Proceedings, Q&A & Attendance',
    issuer: 'Digital Sansad — Lok Sabha & Rajya Sabha',
    url: 'https://sansad.in',
    type: 'Official Record' as const,
  },
  {
    domain: 'Bills, Statutes & Gazette Notifications',
    issuer: 'India Code & eGazette of India',
    url: 'https://egazette.gov.in',
    type: 'Official Record' as const,
  },
  {
    domain: 'Union Budget & Actual Accounts',
    issuer: 'India Budget & Controller General of Accounts',
    url: 'https://indiabudget.gov.in',
    type: 'Official Record' as const,
  },
  {
    domain: 'Public Audits & Findings',
    issuer: 'Comptroller and Auditor General of India (CAG)',
    url: 'https://cag.gov.in',
    type: 'Official Record' as const,
  },
  {
    domain: 'Cabinet & Ministry Announcements',
    issuer: 'Press Information Bureau (PIB)',
    url: 'https://pib.gov.in',
    type: 'Government Claim' as const,
  },
  {
    domain: 'Electoral Results & Affidavits',
    issuer: 'Election Commission of India (ECI)',
    url: 'https://eci.gov.in',
    type: 'Official Record' as const,
  },
  {
    domain: 'Independent Legislative Research',
    issuer: 'PRS Legislative Research (when attributed)',
    url: 'https://prsindia.org',
    type: 'Independent Research' as const,
  },
];

export function InstitutionPage({kind}: {kind: InstitutionKind}) {
  if (kind === 'about') {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{label: 'Today', to: '/today'}, {label: 'About LokLekha'}]}
          eyebrow="Purpose & Mandate"
          title="About LokLekha"
          description="An independent, non-partisan Indian public-record and governance platform helping citizens read primary evidence without spin."
          accent="#B85D16"
        />

        <div className="max-w-[68ch] space-y-6 text-[0.98rem] leading-[1.75] text-[#594E43]">
          <p>
            Public decisions shape everyday life — from laws passed in Parliament to how taxes are
            allocated and whether schemes reach citizens. Yet the official record is scattered
            across hundreds of portals, PDFs, schedules, and audit reports.
          </p>
          <p>
            LokLekha exists to organize that public record calmly, neutrally, and clearly. It is
            not affiliated with any government authority, political party, campaign, or commercial
            interest group.
          </p>
          <div className="border-t border-[#DDD2BF] pt-6">
            <h2 className="font-serif text-[1.5rem] font-medium text-[#1D1814]">
              Six Founding Principles
            </h2>
            <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[#1D1814]">
              <li>Non-partisan presentation with equal evidentiary standards.</li>
              <li>Source-first attribution attached to every factual claim.</li>
              <li>Clear separation of official records, claims, research, and analysis.</li>
              <li>Plain, respectful language accessible to ordinary citizens.</li>
              <li>Zero fabricated records, synthetic statistics, or fictional events.</li>
              <li>Practical civic utility over decorative dashboards.</li>
            </ol>
          </div>
          <div className="pt-2">
            <Link
              to="/today"
              className="font-mono text-[0.7rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase hover:underline hover:underline-offset-4"
            >
              ← Return to Today
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'methodology') {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{label: 'Today', to: '/today'}, {label: 'Methodology & Neutrality'}]}
          eyebrow="Editorial Standards"
          title="Methodology & Neutrality"
          description="How LokLekha classifies evidence, separates claims from facts, and governs any future AI-assisted drafting."
          accent="#1A365D"
        />

        <div className="max-w-[70ch] space-y-8">
          <section className="space-y-4">
            <h2 className="font-serif text-[1.6rem] font-medium text-[#1D1814]">
              Evidence Classification System
            </h2>
            <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
              {[
                {
                  type: 'Official Record' as const,
                  note: 'Primary documents issued by constitutional or statutory bodies (House transcripts, Acts, Gazette orders, Budget statements, CAG reports, ECI filings).',
                },
                {
                  type: 'Government Claim' as const,
                  note: 'Announcements, press releases, or stated targets issued by ministries or the Union executive, distinguishable from audited outcomes.',
                },
                {
                  type: 'Opposition Statement' as const,
                  note: 'Documented statements or positions raised by opposition parties or MPs, strictly dated and attributed.',
                },
                {
                  type: 'Independent Research' as const,
                  note: 'Structured analyses published by named independent research institutions, credited clearly.',
                },
                {
                  type: 'LokLekha Analysis' as const,
                  note: 'Plain-language synthesis written by LokLekha to connect primary documents and explain practical implications.',
                },
                {
                  type: 'AI-Assisted' as const,
                  note: 'Draft summaries assisted by AI tools grounded strictly in supplied primary texts. Never presented as official records or statements.',
                },
              ].map((row) => (
                <div key={row.type} className="grid gap-3 py-4 sm:grid-cols-[210px_1fr] sm:items-start">
                  <div>
                    <EvidenceTag type={row.type} />
                  </div>
                  <p className="text-[0.92rem] leading-[1.62] text-[#594E43]">{row.note}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-6">
            <h2 className="font-serif text-[1.4rem] font-medium text-[#1D1814]">
              Guardrails Against Fabrication
            </h2>
            <p className="mt-2.5 text-[0.92rem] leading-[1.65] text-[#594E43]">
              Whenever an upstream government portal has not published data, is in recess, or is not
              yet connected to LokLekha, the interface states that status directly. No estimated,
              placeholder, or synthetic political figures are ever shown as live fact.
            </p>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[{label: 'Today', to: '/today'}, {label: 'Source Transparency'}]}
        eyebrow="Primary Source Registry"
        title="Source Transparency"
        description="Designated official portals and independent research institutions that will anchor LokLekha’s data pipeline as features are implemented."
        accent="#22543D"
      />

      <div className="overflow-x-auto border border-[#DDD2BF] bg-[#FBF8F3]">
        <table className="w-full min-w-[640px] border-collapse text-left text-[0.9rem]">
          <thead>
            <tr className="border-b border-[#DDD2BF] bg-[#F3EDE2] font-mono text-[0.66rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
              <th className="px-5 py-3.5">Domain</th>
              <th className="px-5 py-3.5">Designated Source</th>
              <th className="px-5 py-3.5">Evidence Class</th>
              <th className="px-5 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAE1D2]">
            {SOURCE_REGISTRY.map((src) => (
              <tr key={src.domain}>
                <td className="px-5 py-4 font-medium text-[#1D1814]">{src.domain}</td>
                <td className="px-5 py-4 text-[#594E43]">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
                  >
                    {src.issuer}
                  </a>
                </td>
                <td className="px-5 py-4">
                  <EvidenceTag type={src.type} />
                </td>
                <td className="px-5 py-4 font-mono text-[0.66rem] tracking-[0.08em] text-[#6F6254] uppercase">
                  Planned
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-[68ch] text-[0.84rem] leading-[1.6] text-[#6F6254]">
        Note: Automated ingestion has not been activated yet. Terms of use, attribution rules, and
        data licensing for each upstream source will be reviewed before integration.
      </p>
    </div>
  );
}
