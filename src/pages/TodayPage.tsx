import {PRIMARY_NAV} from '../data/navigation';
import {Link} from '../lib/router';
import {EvidenceTag} from '../components/platform/EvidenceTag';

const CORE_PILLARS = PRIMARY_NAV.filter((s) =>
  ['parliament', 'politics', 'governance', 'public-money'].includes(s.key),
);

const RESEARCH_SECTION = PRIMARY_NAV.find((s) => s.key === 'research');

const PUBLIC_INTEREST_LINKS = [
  {
    eyebrow: 'Legislation',
    title: 'Bills and legislative stages',
    note: 'Track proposals from introduction to Gazette notification.',
    to: '/parliament/bills',
  },
  {
    eyebrow: 'Oversight',
    title: 'Parliamentary questions & replies',
    note: 'Search Starred and Unstarred questions alongside ministry answers.',
    to: '/parliament/questions',
  },
  {
    eyebrow: 'Representation',
    title: 'Members of Parliament',
    note: 'Constituencies, committees, questions, debates, and official votes.',
    to: '/politics/mps',
  },
  {
    eyebrow: 'Accountability',
    title: 'CAG reports and audit findings',
    note: 'Independent audits connected to departments and public funds.',
    to: '/public-money/cag-audits',
  },
] as const;

export function TodayPage() {
  return (
    <div className="space-y-16 md:space-y-20">
      {/* 1. Editorial introduction */}
      <section aria-labelledby="today-heading" className="border-b border-[#DDD2BF] pb-12">
        <p className="font-mono text-[0.7rem] font-medium tracking-[0.16em] text-[#B85D16] uppercase">
          LokLekha · Read the Republic
        </p>
        <div className="mt-4 grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:items-end">
          <div>
            <h1
              id="today-heading"
              className="font-serif text-[clamp(2.5rem,5.2vw,4.1rem)] font-medium leading-[1.06] tracking-[-0.015em] text-[#1D1814]"
            >
              An independent record of how India is governed.
            </h1>
            <p className="mt-5 max-w-[62ch] text-[1.05rem] leading-[1.7] text-[#594E43]">
              LokLekha is a non-partisan public-information platform that brings together
              Parliament, elected representatives, government decisions, public money, and
              source-backed explainers — clearly written and traceable to primary documents.
            </p>
          </div>
          <div className="border-l-2 border-[#C99A45] pl-5 text-[0.9rem] leading-[1.65] text-[#594E43]">
            <p className="font-mono text-[0.65rem] font-medium tracking-[0.14em] text-[#1A365D] uppercase">
              Platform Status
            </p>
            <p className="mt-2">
              The application architecture and navigation are now established. No live data feeds
              or fabricated records are loaded yet. Each section will be connected and verified one
              feature at a time.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Prominent Daily Parliament Briefing introduction (Feature 1 — next stage) */}
      <section aria-labelledby="briefing-heading" className="border-b border-[#DDD2BF] pb-14">
        <div className="grid gap-8 rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/75 p-6 sm:p-9 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#1A365D]/30 bg-[#FBF8F3] px-2.5 py-1 font-mono text-[0.65rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#22543D]" />
                Feature 01 · Live Structure
              </span>
              <EvidenceTag type="Official Record" />
            </div>

            <h2
              id="briefing-heading"
              className="mt-5 font-serif text-[clamp(1.85rem,3.4vw,2.55rem)] font-medium leading-[1.12] text-[#1D1814]"
            >
              Daily Parliament Briefing
            </h2>

            <p className="mt-4 max-w-[60ch] text-[0.96rem] leading-[1.68] text-[#594E43]">
              The first functional feature planned for LokLekha. Once connected to official House
              records, this space will publish a concise, neutral daily summary covering both Lok
              Sabha and Rajya Sabha sittings, key debates, notable questions and ministerial
              replies, bills moved, and why each development matters to citizens.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[0.86rem] font-medium">
              <Link
                to="/today/parliament"
                className="inline-flex items-center gap-2 rounded-sm bg-[#1A365D] px-4 py-2 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#FBF8F3] uppercase transition-colors hover:bg-[#152B4A]"
              >
                <span>Open Daily Parliament Briefing</span>
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                to="/today/parliament/admin"
                className="text-[#1A365D] underline decoration-[#1A365D]/35 underline-offset-4 transition-colors hover:decoration-[#1A365D]"
              >
                Review Console
              </Link>
              <Link
                to="/methodology"
                className="text-[#594E43] transition-colors hover:text-[#1D1814] hover:underline hover:underline-offset-4"
              >
                Read source methodology
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between border-t border-[#DDD2BF] pt-6 lg:border-l lg:border-t-0 lg:pl-9 lg:pt-0">
            <div>
              <h3 className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
                Planned Briefing Sections
              </h3>
              <ul className="mt-4 space-y-2.5 text-[0.9rem] text-[#1D1814]">
                {[
                  'Session & sitting status for both Houses',
                  'Important discussions and attributed speakers',
                  'Key questions asked and ministerial replies',
                  'Bills introduced, debated, or passed',
                  'Plain-language “Why this matters” note',
                  'Direct links to primary source documents',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-[#8F641B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-6 border-t border-[#DDD2BF] pt-4 font-mono text-[0.64rem] tracking-[0.08em] text-[#6F6254] uppercase">
              Status: Ready for source ingestion · Zero fabricated records loaded
            </p>
          </div>
        </div>
      </section>

      {/* 3. Core Entry Points: Parliament, Politics, Governance, Public Money */}
      <section aria-labelledby="pillars-heading" className="border-b border-[#DDD2BF] pb-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Platform Directory
            </p>
            <h2
              id="pillars-heading"
              className="mt-2 font-serif text-[clamp(1.8rem,3vw,2.35rem)] font-medium leading-[1.15] text-[#1D1814]"
            >
              Four core areas of the public record
            </h2>
          </div>
        </div>

        <div className="grid gap-px border border-[#DDD2BF] bg-[#DDD2BF] md:grid-cols-2">
          {CORE_PILLARS.map((section) => (
            <article key={section.key} className="flex flex-col bg-[#FBF8F3] p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-mono text-[0.66rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{backgroundColor: section.accent}}
                  />
                  {section.eyebrow}
                </span>
                <span className="font-mono text-[0.62rem] tracking-[0.08em] text-[#6F6254] uppercase">
                  {section.stage}
                </span>
              </div>

              <h3 className="mt-4 font-serif text-[1.75rem] font-medium leading-[1.15] text-[#1D1814]">
                <Link
                  to={section.path}
                  className="transition-colors hover:text-[#1A365D] hover:underline hover:decoration-[#1A365D]/35 hover:underline-offset-4"
                >
                  {section.label}
                </Link>
              </h3>

              <p className="mt-3 max-w-[54ch] text-[0.93rem] leading-[1.65] text-[#594E43]">
                {section.summary}
              </p>

              <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#EAE1D2] pt-4 text-[0.83rem]">
                {section.children.map((child) => (
                  <li key={child.path}>
                    <Link
                      to={child.path}
                      className="text-[#1A365D] transition-colors hover:underline hover:underline-offset-4"
                    >
                      {child.shortLabel ?? child.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-6">
                <Link
                  to={section.path}
                  className="inline-flex items-center gap-1.5 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#1D1814] uppercase transition-colors hover:text-[#1A365D]"
                >
                  <span>Open {section.label}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Important Areas of Public Interest */}
      <section aria-labelledby="interest-heading" className="border-b border-[#DDD2BF] pb-14">
        <div className="mb-7">
          <p className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
            Key Tracks
          </p>
          <h2
            id="interest-heading"
            className="mt-2 font-serif text-[clamp(1.7rem,2.8vw,2.2rem)] font-medium leading-[1.15] text-[#1D1814]"
          >
            Important areas of public interest
          </h2>
        </div>

        <div className="divide-y divide-[#DDD2BF] border-y border-[#DDD2BF]">
          {PUBLIC_INTEREST_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="group flex flex-col gap-2 py-5 transition-colors hover:bg-[#F3EDE2]/60 sm:flex-row sm:items-center sm:justify-between sm:px-3"
            >
              <div>
                <p className="font-mono text-[0.64rem] font-medium tracking-[0.12em] text-[#6F6254] uppercase">
                  {item.eyebrow}
                </p>
                <h3 className="mt-1 font-serif text-[1.4rem] font-medium text-[#1D1814] transition-colors group-hover:text-[#1A365D]">
                  {item.title}
                </h3>
                <p className="mt-1 text-[0.88rem] text-[#594E43]">{item.note}</p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 font-mono text-[0.72rem] text-[#1A365D] transition-transform group-hover:translate-x-1"
              >
                View section →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Research & Explainers */}
      {RESEARCH_SECTION && (
        <section aria-labelledby="research-heading" className="border-b border-[#DDD2BF] pb-14">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.45fr]">
            <div>
              <p className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#1A365D] uppercase">
                Research & Explainers
              </p>
              <h2
                id="research-heading"
                className="mt-2 font-serif text-[clamp(1.75rem,3vw,2.3rem)] font-medium leading-[1.15] text-[#1D1814]"
              >
                Complex policy issues, explained from verified sources.
              </h2>
              <p className="mt-3 max-w-[46ch] text-[0.94rem] leading-[1.68] text-[#594E43]">
                {RESEARCH_SECTION.summary}
              </p>
              <Link
                to={RESEARCH_SECTION.path}
                className="mt-5 inline-flex items-center gap-1.5 font-mono text-[0.68rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase hover:underline hover:underline-offset-4"
              >
                <span>Open Research Index</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {RESEARCH_SECTION.children.map((topic) => (
                <Link
                  key={topic.path}
                  to={topic.path}
                  className="group rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-4 transition-colors hover:border-[#1A365D]/40 hover:bg-[#F3EDE2]/65"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-[1.22rem] font-medium text-[#1D1814] group-hover:text-[#1A365D]">
                      {topic.label}
                    </h3>
                    <span aria-hidden="true" className="text-[0.8rem] text-[#6F6254] group-hover:text-[#1A365D]">
                      →
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[0.82rem] leading-[1.5] text-[#594E43]">
                    {topic.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Evidence labelling legend */}
      <section aria-labelledby="evidence-heading">
        <div className="grid gap-6 md:grid-cols-[1fr_1.6fr] md:items-center">
          <div>
            <p className="font-mono text-[0.66rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Editorial Standards
            </p>
            <h2
              id="evidence-heading"
              className="mt-2 font-serif text-[1.55rem] font-medium leading-[1.2] text-[#1D1814]"
            >
              Every record will distinguish evidence from claims.
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <EvidenceTag type="Official Record" />
            <EvidenceTag type="Government Claim" />
            <EvidenceTag type="Opposition Statement" />
            <EvidenceTag type="Independent Research" />
            <EvidenceTag type="LokLekha Analysis" />
            <EvidenceTag type="AI-Assisted" />
          </div>
        </div>
      </section>
    </div>
  );
}
