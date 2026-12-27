import type {MouseEvent} from 'react';
import {Link} from '../lib/router';
import {AshokaChakra} from './AshokaChakra';

interface GlobalChromeProps {
  heroBeat: string;
  showEnterCta?: boolean;
  onScrollTop?: () => void;
}

export function GlobalChrome({
  heroBeat,
  showEnterCta = false,
  onScrollTop,
}: GlobalChromeProps) {
  const goTop = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onScrollTop) onScrollTop();
    else window.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-none bg-transparent text-[#F6F0E4]">
        <div
          className="mx-auto flex h-16 max-w-[1920px] items-center justify-between px-5 md:h-[4.5rem] md:px-10"
          style={{textShadow: '0 2px 16px rgba(15,11,8,0.68), 0 1px 4px rgba(15,11,8,0.5)'}}
        >
          <a
            href="#hero-stage"
            onClick={goTop}
            aria-label="LokLekha — back to top"
            className="flex shrink-0 items-center gap-3 transition-opacity duration-200 hover:opacity-85"
          >
            <AshokaChakra
              className="size-5 shrink-0 text-[#E9C274] drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] md:size-[23px]"
              strokeWidth={1.35}
            />
            <span className="font-display text-[0.78rem] tracking-[0.34em] md:text-[0.88rem] md:tracking-[0.38em]">
              LOKLEKHA
            </span>
          </a>

          <Link
            to="/today"
            className="inline-flex items-center gap-2 font-mono text-[0.62rem] font-medium tracking-[0.18em] text-[#F6F0E4]/92 uppercase transition-colors duration-200 hover:text-[#E9C274] sm:text-[0.68rem]"
          >
            <span>Enter Platform</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      {/* Graceful end-of-film handoff invitation (appears once scrolling reaches the final chapter) */}
      <div
        className={`fixed inset-x-0 bottom-16 z-40 flex justify-center px-5 transition-all duration-500 ease-out md:bottom-8 ${
          showEnterCta
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <Link
          to="/today"
          tabIndex={showEnterCta ? 0 : -1}
          className="luxe-pill inline-flex items-center gap-3 rounded-sm px-5 py-2.5 font-mono text-[0.68rem] font-medium tracking-[0.18em] text-[#F6F0E4] uppercase transition-colors hover:border-[#E9C274]/70 hover:text-[#E9C274]"
        >
          <span>Enter LokLekha</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <aside
        aria-live="polite"
        aria-label="Current chapter"
        className="pointer-events-none fixed bottom-6 right-5 z-40 md:bottom-8 md:right-10"
      >
        <div className="luxe-pill inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 font-mono text-[0.58rem] font-medium tracking-[0.18em] text-[#F6F0E4] uppercase tabular-nums sm:text-[0.64rem] sm:tracking-[0.2em]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#E07820] shadow-[0_0_8px_rgba(224,120,32,0.85)]"
          />
          <span>{heroBeat}</span>
        </div>
      </aside>
    </>
  );
}
