import {FOOTER_LINKS} from '../../data/navigation';
import {Link} from '../../lib/router';
import {AshokaChakra} from '../AshokaChakra';

export function PlatformFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#DDD2BF] bg-[#F3EDE2] text-[#1D1814]">
      <div className="mx-auto max-w-[1280px] px-5 py-12 md:px-8 md:py-16">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Link to="/today" className="inline-flex items-center gap-2.5 text-[#1D1814]">
              <AshokaChakra className="size-6 text-[#1A365D]" strokeWidth={1.35} />
              <span className="font-serif text-[1.2rem] font-semibold tracking-[0.16em] uppercase">
                LokLekha
              </span>
            </Link>
            <p className="mt-4 max-w-[46ch] text-[0.9rem] leading-[1.65] text-[#594E43]">
              An independent, non-partisan Indian public-record and governance platform built to
              make Parliament, laws, executive decisions, and public money clear and verifiable.
            </p>
            <p className="mt-4 font-mono text-[0.65rem] tracking-[0.1em] text-[#6F6254] uppercase">
              Not affiliated with any government, political party, or public authority.
            </p>
          </div>

          <div>
            <h2 className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Sections
            </h2>
            <ul className="mt-4 space-y-2.5 text-[0.88rem]">
              {FOOTER_LINKS.platform.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className="text-[#1D1814] transition-colors hover:text-[#1A365D] hover:underline hover:underline-offset-4"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
              Purpose & Transparency
            </h2>
            <ul className="mt-4 space-y-2.5 text-[0.88rem]">
              {FOOTER_LINKS.transparency.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className="text-[#1D1814] transition-colors hover:text-[#1A365D] hover:underline hover:underline-offset-4"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[#DDD2BF] pt-6 font-mono text-[0.66rem] tracking-[0.08em] text-[#6F6254] uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} LokLekha · Read the Republic</span>
          <span>Source-first · Zero fabricated records</span>
        </div>
      </div>
    </footer>
  );
}
