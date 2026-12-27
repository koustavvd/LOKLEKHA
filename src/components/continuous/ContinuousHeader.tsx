import {useEffect, useState} from 'react';
import {AshokaChakra} from '../AshokaChakra';

export interface AnchorNavItem {
  id: string;
  label: string;
}

export const CONTINUOUS_NAV_ITEMS: AnchorNavItem[] = [
  {id: 'section-parliament', label: 'Parliament'},
  {id: 'section-politics', label: 'Politics'},
  {id: 'section-governance', label: 'Governance'},
  {id: 'section-public-money', label: 'Public Money'},
  {id: 'section-research', label: 'Research'},
  {id: 'section-record', label: 'About'},
];

interface ContinuousHeaderProps {
  activeSection: string;
  overFilm: boolean;
  onJump: (sectionId: string) => void;
}

export function ContinuousHeader({
  activeSection,
  overFilm,
  onJump,
}: ContinuousHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSelect = (id: string) => {
    setMobileOpen(false);
    onJump(id);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        overFilm
          ? 'border-none bg-transparent text-[#F6F0E4]'
          : 'border-b border-[#E9C274]/18 bg-[#0F0B08]/88 text-[#F6F0E4] backdrop-blur-md'
      }`}
    >
      <div
        className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 md:h-[4.25rem] md:px-10"
        style={
          overFilm
            ? {textShadow: '0 2px 16px rgba(15,11,8,0.72), 0 1px 4px rgba(15,11,8,0.55)'}
            : undefined
        }
      >
        <button
          type="button"
          onClick={() => handleSelect('section-republic')}
          aria-label="LokLekha — scroll to top"
          className="flex shrink-0 items-center gap-2.5 text-left transition-opacity hover:opacity-85"
        >
          <AshokaChakra
            className="size-5 shrink-0 text-[#E9C274] drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] md:size-[22px]"
            strokeWidth={1.35}
          />
          <span className="font-display text-[0.76rem] tracking-[0.32em] md:text-[0.84rem] md:tracking-[0.36em]">
            LOKLEKHA
          </span>
        </button>

        {/* Compact in-page anchor navigation (never opens a separate public page) */}
        <nav aria-label="Section navigation" className="hidden items-center gap-5 lg:flex xl:gap-7">
          {CONTINUOUS_NAV_ITEMS.map((item) => {
            const active =
              activeSection === item.id ||
              (item.id === 'section-parliament' &&
                ['section-briefing', 'section-explorer', 'section-bills'].includes(activeSection));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 font-mono text-[0.66rem] font-medium tracking-[0.14em] uppercase transition-colors ${
                  active ? 'text-[#E9C274]' : 'text-[#F6F0E4]/85 hover:text-[#E9C274]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-[#E9C274]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex size-9 items-center justify-center rounded-sm border border-[#E9C274]/30 text-[#F6F0E4] transition-colors hover:bg-white/10 lg:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            className="size-4"
            aria-hidden="true"
          >
            {mobileOpen ? (
              <path d="M6 6l12 12M18 6 6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile anchor drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile section navigation"
          className="border-t border-[#E9C274]/20 bg-[#0F0B08]/96 px-5 pb-5 pt-3 backdrop-blur-md lg:hidden"
        >
          <ul className="divide-y divide-[#F6F0E4]/10">
            {CONTINUOUS_NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className="w-full py-3 text-left font-mono text-[0.72rem] tracking-[0.16em] text-[#F6F0E4]/90 uppercase hover:text-[#E9C274]"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
