import {AshokaChakra} from '../AshokaChakra';
import {EvidenceTag} from '../platform/EvidenceTag';
import {Link} from '../../lib/router';
import {SectionReveal} from './SectionReveal';

/** SECTION 02 — WHY LOKLEKHA EXISTS (Warm archival parchment emerging from the golden 2047 pustak) */
export function SectionWhy({onJump}: {onJump: (id: string) => void}) {
  return (
    <section
      id="section-why"
      aria-labelledby="why-heading"
      className="relative overflow-hidden bg-[#FBF8F3] text-[#1D1814]"
    >
      {/* Subtle seamless atmospheric blend out of the dark film ground */}
      <div
        aria-hidden="true"
        className="h-20 w-full bg-gradient-to-b from-[#0F0B08] via-[#2C2017]/55 to-[#FBF8F3]"
      />

      {/* Quiet rotated 24-spoke Chakra watermark */}
      <AshokaChakra
        detailed
        strokeWidth={0.7}
        className="pointer-events-none absolute -right-28 top-28 size-[420px] text-[#C99A45]/10 md:size-[540px]"
      />

      <div className="relative mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <SectionReveal>
          <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#B85D16] uppercase">
            02 · Why LokLekha Exists
          </p>
          <h2
            id="why-heading"
            className="mt-5 max-w-[18ch] font-serif text-[clamp(2.6rem,5.6vw,4.7rem)] font-medium leading-[1.03] tracking-[-0.02em] text-[#1D1814]"
          >
            An independent record of how India is governed.
          </h2>
          <p className="mt-6 max-w-[62ch] text-[1.08rem] leading-[1.72] text-[#594E43]">
            Decisions made inside Parliament, ministries, and budgets shape everyday life — yet
            the official record sits scattered across thousands of PDFs and portals. LokLekha
            organises those primary records calmly, without partisan spin or invented numbers.
          </p>
        </SectionReveal>

        <div className="mt-14 grid gap-x-10 gap-y-8 border-t border-[#DDD2BF] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['01', 'Non-Partisan', 'Equal evidentiary standard across Treasury and Opposition benches.'],
            ['02', 'Source-First', 'Every factual claim cites its official document, issuer, and date.'],
            ['03', 'Transparent', 'Clearly separates records, claims, independent research, and analysis.'],
            ['04', 'Zero Fabrication', 'Honest empty states whenever upstream data is unpublished or unconnected.'],
          ].map(([num, title, desc], i) => (
            <SectionReveal key={num} delayMs={i * 70}>
              <span className="font-mono text-[0.68rem] tracking-[0.16em] text-[#8F641B]">{num}</span>
              <h3 className="mt-2 font-serif text-[1.5rem] font-medium text-[#1D1814]">{title}</h3>
              <p className="mt-2 text-[0.9rem] leading-[1.6] text-[#594E43]">{desc}</p>
            </SectionReveal>
          ))}
        </div>

        <SectionReveal className="mt-14 flex flex-wrap items-center justify-between gap-6 border-t border-[#DDD2BF] pt-8">
          <div className="flex flex-wrap gap-2">
            <EvidenceTag type="Official Record" />
            <EvidenceTag type="Government Claim" />
            <EvidenceTag type="Opposition Statement" />
            <EvidenceTag type="Independent Research" />
            <EvidenceTag type="LokLekha Analysis" />
            <EvidenceTag type="AI-Assisted" />
          </div>
          <button
            type="button"
            onClick={() => onJump('section-parliament')}
            className="font-mono text-[0.68rem] font-medium tracking-[0.16em] text-[#1A365D] uppercase hover:underline hover:underline-offset-4"
          >
            Continue to Parliament ↓
          </button>
        </SectionReveal>
      </div>
    </section>
  );
}

/** SECTION 03 — PARLIAMENT (Deep architectural ink band bridging into the working Parliament tools) */
export function SectionParliamentIntro({onJump}: {onJump: (id: string) => void}) {
  return (
    <section
      id="section-parliament"
      aria-labelledby="parliament-intro-heading"
      className="relative bg-[#101820] text-[#F6F0E4]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <SectionReveal>
          <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#E9C274] uppercase">
            03 · Parliament of India
          </p>
          <div className="mt-4 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <h2
              id="parliament-intro-heading"
              className="font-serif text-[clamp(2.4rem,5vw,4.2rem)] font-medium leading-[1.05] text-[#F6F0E4]"
            >
              Two Houses. Every debate, question, and law in view.
            </h2>
            <p className="text-[0.98rem] leading-[1.7] text-[#F6F0E4]/72">
              Scroll directly into LokLekha’s three working parliamentary modules — Daily
              Briefing, Parliament Explorer, and the Bill Tracker — without leaving this page.
            </p>
          </div>
        </SectionReveal>

        {/* Distinct bicameral architectural split */}
        <div className="mt-14 grid gap-px border border-[#E9C274]/22 bg-[#E9C274]/22 md:grid-cols-2">
          <div className="bg-[#111C18] p-7 sm:p-9">
            <p className="font-mono text-[0.64rem] tracking-[0.18em] text-[#6FB38E] uppercase">
              House of the People · Lower House
            </p>
            <h3 className="mt-2 font-serif text-[2.2rem] font-medium text-[#F6F0E4]">Lok Sabha</h3>
            <p className="mt-3 text-[0.92rem] leading-[1.65] text-[#F6F0E4]/72">
              Daily lists of business, Starred and Unstarred questions, debates, Money Bills, and
              recorded voting outcomes.
            </p>
            <div className="mt-6 flex flex-wrap gap-4 font-mono text-[0.66rem] uppercase tracking-[0.12em]">
              <button
                type="button"
                onClick={() => onJump('section-briefing')}
                className="text-[#E9C274] hover:underline hover:underline-offset-4"
              >
                Daily Briefing ↓
              </button>
              <a
                href="https://sansad.in/ls"
                target="_blank"
                rel="noreferrer"
                className="text-[#F6F0E4]/70 underline underline-offset-4 hover:text-[#F6F0E4]"
              >
                sansad.in/ls ↗
              </a>
            </div>
          </div>

          <div className="bg-[#1E1316] p-7 sm:p-9">
            <p className="font-mono text-[0.64rem] tracking-[0.18em] text-[#D78893] uppercase">
              Council of States · Upper House
            </p>
            <h3 className="mt-2 font-serif text-[2.2rem] font-medium text-[#F6F0E4]">Rajya Sabha</h3>
            <p className="mt-3 text-[0.92rem] leading-[1.65] text-[#F6F0E4]/72">
              Council proceedings, Special Mentions, Calling Attention discussions, committee
              reports, and legislative revisions.
            </p>
            <div className="mt-6 flex flex-wrap gap-4 font-mono text-[0.66rem] uppercase tracking-[0.12em]">
              <button
                type="button"
                onClick={() => onJump('section-explorer')}
                className="text-[#E9C274] hover:underline hover:underline-offset-4"
              >
                Explore Archive ↓
              </button>
              <a
                href="https://sansad.in/rs"
                target="_blank"
                rel="noreferrer"
                className="text-[#F6F0E4]/70 underline underline-offset-4 hover:text-[#F6F0E4]"
              >
                sansad.in/rs ↗
              </a>
            </div>
          </div>
        </div>

        {/* Seamless in-page jump index to Sections 04, 05, 06 */}
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#F6F0E4]/14 pt-6 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[#E9C274]">
          <button type="button" onClick={() => onJump('section-briefing')} className="hover:underline underline-offset-4">
            04 · Daily Briefing ↓
          </button>
          <button type="button" onClick={() => onJump('section-explorer')} className="hover:underline underline-offset-4">
            05 · Parliament Explorer ↓
          </button>
          <button type="button" onClick={() => onJump('section-bills')} className="hover:underline underline-offset-4">
            06 · Bill Tracker ↓
          </button>
        </div>
      </div>
    </section>
  );
}

/** SECTION 07 — POLITICS (Deep slate-indigo typographic ledger) */
export function SectionPolitics() {
  const items = [
    ['Political Parties', 'National & regional recognition status, official seat counts, and dated public positions.', 'Election Commission of India · House Rosters'],
    ['Members of Parliament', 'Constituencies, terms, committees, parliamentary questions, speeches, and available votes.', 'Digital Sansad Member Profiles'],
    ['Politicians', 'Officeholding timelines and official disclosures linked to Form 26 affidavits.', 'ECI Affidavits · Official Gazettes'],
    ['Elections', 'Verified Lok Sabha & State Assembly results, voter turnout, and margins.', 'ECI Statistical Reports'],
    ['Constituencies', 'Delimitation-aligned parliamentary geographies connecting representatives to history.', 'ECI · Delimitation Commission'],
  ];

  return (
    <section
      id="section-politics"
      aria-labelledby="politics-heading"
      className="bg-[#121923] text-[#F6F0E4]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F6F0E4]/15 pb-8">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#E9C274] uppercase">
                07 · Politics & Representation
              </p>
              <h2 id="politics-heading" className="mt-3 font-serif text-[clamp(2.2rem,4.6vw,3.8rem)] font-medium leading-[1.06]">
                The people, parties, and mandates behind every vote.
              </h2>
            </div>
            <span className="rounded-sm border border-[#E9C274]/35 px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#E9C274]">
              Planned · Phases 4, 5 & 8
            </span>
          </div>
        </SectionReveal>

        <div className="divide-y divide-[#F6F0E4]/12 border-b border-[#F6F0E4]/12">
          {items.map(([title, desc, source], i) => (
            <SectionReveal key={title} delayMs={i * 45}>
              <div className="grid gap-3 py-6 md:grid-cols-[260px_1fr_240px] md:items-baseline">
                <h3 className="font-serif text-[1.5rem] font-medium text-[#F6F0E4]">{title}</h3>
                <p className="text-[0.92rem] leading-[1.6] text-[#F6F0E4]/72">{desc}</p>
                <p className="font-mono text-[0.64rem] tracking-[0.08em] text-[#E9C274]/85 md:text-right">
                  {source}
                </p>
              </div>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** SECTION 08 — GOVERNANCE (Warm sandstone editorial layout) */
export function SectionGovernance() {
  const tracks = [
    ['Central Government', 'Council of Ministers portfolios and Cabinet decisions sourced to Cabinet Secretariat & PIB.'],
    ['Ministries', 'Mandates, attached departments, linked bills, budget heads, and annual reports.'],
    ['Policies & Circulars', 'Draft consultations, regulatory frameworks, and notified e-Gazette orders.'],
    ['Government Schemes', 'Eligibility, nodal ministry, stated targets separated clearly from verified delivery.'],
    ['Implementation & Outcomes', 'Comparing announcements against parliamentary replies, outcome budgets, and audits.'],
  ];

  return (
    <section
      id="section-governance"
      aria-labelledby="governance-heading"
      className="bg-[#EFE6D5] text-[#1D1814]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.45fr]">
          <SectionReveal>
            <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#22543D] uppercase">
              08 · Governance
            </p>
            <h2 id="governance-heading" className="mt-3 font-serif text-[clamp(2.2rem,4.4vw,3.6rem)] font-medium leading-[1.06]">
              From Cabinet approval to on-the-ground execution.
            </h2>
            <p className="mt-4 max-w-[44ch] text-[0.96rem] leading-[1.7] text-[#594E43]">
              Every executive announcement will be tracked against Gazette notifications,
              parliamentary replies, and audited outcomes — never taking press releases at face
              value.
            </p>
            <span className="mt-6 inline-block rounded-sm border border-[#22543D]/30 bg-[#FBF8F3] px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#22543D]">
              Planned · Phase 7
            </span>
          </SectionReveal>

          <div className="divide-y divide-[#D4C6AE] border-y border-[#D4C6AE]">
            {tracks.map(([title, desc], i) => (
              <SectionReveal key={title} delayMs={i * 45}>
                <div className="flex gap-5 py-5">
                  <span className="font-mono text-[0.7rem] text-[#8F641B]">0{i + 1}</span>
                  <div>
                    <h3 className="font-serif text-[1.45rem] font-medium text-[#1D1814]">{title}</h3>
                    <p className="mt-1 text-[0.9rem] leading-[1.58] text-[#594E43]">{desc}</p>
                  </div>
                </div>
              </SectionReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** SECTION 09 — PUBLIC MONEY (Deep forest-obsidian ledger band) */
export function SectionPublicMoney() {
  const rows = [
    ['Union Budget', 'BE / RE / Actuals across receipts, revenue, capital spending, and deficit', 'indiabudget.gov.in'],
    ['Public Expenditure', 'Monthly and annual actual accounts vs. budgeted estimates', 'cga.nic.in'],
    ['Ministry-Wise Spending', 'Multi-year Demands for Grants with transparent budget-head notes', 'indiabudget.gov.in'],
    ['Scheme Allocations', 'Reported annual releases compared against announced outlays', 'Expenditure Budget'],
    ['CAG Audits & Findings', 'Performance & compliance audit reports with government responses', 'cag.gov.in'],
  ];

  return (
    <section
      id="section-public-money"
      aria-labelledby="money-heading"
      className="bg-[#0F1B15] text-[#F6F0E4]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#7EC19C] uppercase">
                09 · Public Money
              </p>
              <h2 id="money-heading" className="mt-3 font-serif text-[clamp(2.2rem,4.6vw,3.8rem)] font-medium leading-[1.06]">
                Follow every rupee from allocation to audit.
              </h2>
            </div>
            <span className="rounded-sm border border-[#7EC19C]/35 px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#7EC19C]">
              Planned · Phase 6
            </span>
          </div>
          <p className="mt-4 max-w-[64ch] text-[0.96rem] leading-[1.7] text-[#F6F0E4]/72">
            Zero decorative charts or invented rupee figures. Visualisations will render strictly
            from verified official Budget, CGA, and CAG datasets once ingested.
          </p>
        </SectionReveal>

        <div className="mt-12 overflow-x-auto border-y border-[#7EC19C]/25">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <tbody className="divide-y divide-[#F6F0E4]/10">
              {rows.map(([title, desc, src]) => (
                <tr key={title}>
                  <td className="py-5 pr-6 font-serif text-[1.45rem] font-medium text-[#F6F0E4]">
                    {title}
                  </td>
                  <td className="py-5 pr-6 text-[0.9rem] text-[#F6F0E4]/72">{desc}</td>
                  <td className="py-5 text-right font-mono text-[0.66rem] text-[#7EC19C] whitespace-nowrap">
                    {src}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/** SECTION 10 — RESEARCH AND INDIA (Open parchment magazine index) */
export function SectionResearch() {
  const domains = [
    ['Economy', 'Growth, inflation, public debt, taxation, and fiscal policy primers from MoSPI & RBI.'],
    ['Education', 'School and higher education funding, UDISE+ & AISHE indicators, and statutory policy.'],
    ['Healthcare', 'Public health spending, NFHS survey context, insurance schemes, and audits.'],
    ['Employment', 'PLFS definitions (LFPR, WPR, unemployment), labour codes, and job programmes.'],
    ['Agriculture', 'MSP, procurement, subsidies, irrigation, and farm-income data explained plainly.'],
    ['Infrastructure', 'Transport, energy, digital public infrastructure, and capital execution records.'],
    ['National Explainers', 'How a Bill becomes an Act, Starred vs. Unstarred Q&A, reading the Union Budget.'],
  ];

  return (
    <section
      id="section-research"
      aria-labelledby="research-heading"
      className="bg-[#FBF8F3] text-[#1D1814]"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-10 md:py-28">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD2BF] pb-8">
            <div>
              <p className="font-mono text-[0.7rem] font-medium tracking-[0.2em] text-[#1A365D] uppercase">
                10 · Research & India
              </p>
              <h2 id="research-heading" className="mt-3 font-serif text-[clamp(2.2rem,4.6vw,3.8rem)] font-medium leading-[1.06]">
                Evidence-based explainers on the issues shaping India.
              </h2>
            </div>
            <span className="rounded-sm border border-[#1A365D]/25 px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#1A365D]">
              Planned · Phase 9
            </span>
          </div>
        </SectionReveal>

        <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {domains.map(([title, desc], i) => (
            <SectionReveal key={title} delayMs={i * 40}>
              <article className="border-t border-[#DDD2BF] pt-4">
                <h3 className="font-serif text-[1.5rem] font-medium text-[#1D1814]">{title}</h3>
                <p className="mt-2 text-[0.9rem] leading-[1.62] text-[#594E43]">{desc}</p>
              </article>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** SECTION 11 — THE PUBLIC RECORD (Dignified dark obsidian closing finale + sources + review console links) */
export function SectionPublicRecord({onTop}: {onTop: () => void}) {
  const year = new Date().getFullYear();
  const sources = [
    ['Digital Sansad (Lok Sabha)', 'https://sansad.in/ls', 'Proceedings, Q&A, Bills & Business'],
    ['Digital Sansad (Rajya Sabha)', 'https://sansad.in/rs', 'Council Proceedings, Q&A & Bills'],
    ['Parliament Digital Library', 'https://elibrary.sansad.in/home', 'Historical Debate PDFs'],
    ['India Code', 'https://www.indiacode.nic.in/', 'Enacted Central Acts'],
    ['e-Gazette of India', 'https://egazette.gov.in/', 'Gazette Notifications & Acts'],
    ['India Budget / CGA', 'https://indiabudget.gov.in', 'Budget Statements & Accounts'],
    ['CAG of India', 'https://cag.gov.in', 'Audit Reports & Findings'],
    ['Election Commission of India', 'https://eci.gov.in', 'Election Results & Affidavits'],
    ['PRS Legislative Research', 'https://prsindia.org', 'Secondary Research Only'],
  ];

  return (
    <footer
      id="section-record"
      aria-labelledby="record-heading"
      className="bg-[#0F0B08] text-[#F6F0E4]"
    >
      <div className="mx-auto max-w-[1280px] px-5 pb-14 pt-24 md:px-10 md:pt-32">
        <SectionReveal>
          <div className="flex flex-col items-center text-center">
            <AshokaChakra detailed strokeWidth={1.05} className="size-12 text-[#E9C274]" />
            <p className="mt-5 font-mono text-[0.7rem] font-medium tracking-[0.22em] text-[#E9C274] uppercase">
              11 · The Public Record
            </p>
            <h2
              id="record-heading"
              className="mt-4 max-w-[20ch] font-serif text-[clamp(2.3rem,5vw,4rem)] font-medium leading-[1.06]"
            >
              Read the evidence. Form your own view.
            </h2>
            <p className="mt-5 max-w-[60ch] text-[0.98rem] leading-[1.7] text-[#F6F0E4]/72">
              LokLekha is an independent, non-partisan public-record platform. It is not affiliated
              with any government, political party, campaign, or public authority. Every factual
              claim must trace to a verifiable primary source.
            </p>
          </div>
        </SectionReveal>

        {/* Source transparency directory */}
        <div className="mt-16 grid gap-px border border-[#E9C274]/20 bg-[#E9C274]/20 sm:grid-cols-2 lg:grid-cols-3">
          {sources.map(([name, url, scope]) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="bg-[#140F0B] p-5 transition-colors hover:bg-[#1C150F]"
            >
              <div className="font-serif text-[1.22rem] font-medium text-[#F6F0E4]">{name} ↗</div>
              <div className="mt-1 font-mono text-[0.62rem] tracking-[0.06em] text-[#E9C274]/75">
                {scope}
              </div>
            </a>
          ))}
        </div>

        {/* Quiet editorial bottom bar */}
        <div className="mt-14 flex flex-col gap-5 border-t border-[#F6F0E4]/14 pt-8 text-[0.74rem] text-[#F6F0E4]/62 md:flex-row md:items-center md:justify-between">
          <div className="font-mono text-[0.64rem] tracking-[0.12em] uppercase">
            © {year} LokLekha · Read the Republic · Zero Fabricated Records
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[0.64rem] tracking-[0.12em] uppercase">
            <Link to="/today/parliament/admin" className="hover:text-[#E9C274]">
              Briefing Review Console
            </Link>
            <Link to="/bills/review" className="hover:text-[#E9C274]">
              Bill Review Console
            </Link>
            <button
              type="button"
              onClick={onTop}
              className="text-[#E9C274] hover:underline hover:underline-offset-4"
            >
              Back to Top ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
