import {useEffect, useRef, useState} from 'react';
import {PRIMARY_NAV, type PrimarySectionConfig} from '../../data/navigation';
import {Link, isRouteActive, useRouter} from '../../lib/router';
import {AshokaChakra} from '../AshokaChakra';

export function PlatformHeader() {
  const {pathname} = useRouter();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpenKey(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenKey(null);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenKey(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const toggleDropdown = (key: string) => {
    setOpenKey((curr) => (curr === key ? null : key));
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#DDD2BF] bg-[#FBF8F3]/96 backdrop-blur-sm">
      {/* Subtle 2px institutional rule across top edge */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, #B85D16 0%, #B85D16 18%, #C99A45 50%, #22543D 82%, #22543D 100%)',
        }}
      />

      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-5 md:px-8">
        {/* Brand mark */}
        <Link
          to="/today"
          aria-label="LokLekha — Today homepage"
          className="flex shrink-0 items-center gap-2.5 text-[#1D1814] transition-opacity hover:opacity-80"
        >
          <AshokaChakra className="size-6 shrink-0 text-[#1A365D]" strokeWidth={1.35} />
          <div className="flex flex-col leading-none">
            <span className="font-serif text-[1.18rem] font-semibold tracking-[0.16em] text-[#1D1814] uppercase">
              LokLekha
            </span>
            <span className="mt-0.5 font-mono text-[0.52rem] tracking-[0.22em] text-[#6F6254] uppercase">
              Read the Republic
            </span>
          </div>
        </Link>

        {/* Desktop compact primary navigation */}
        <nav
          ref={navRef}
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {PRIMARY_NAV.map((section: PrimarySectionConfig) => {
            const active = isRouteActive(pathname, section.path);
            const hasChildren = section.children.length > 0;
            const isOpen = openKey === section.key;

            if (!hasChildren) {
              return (
                <Link
                  key={section.key}
                  to={section.path}
                  aria-current={active ? 'page' : undefined}
                  className={`relative rounded-sm px-3 py-2 text-[0.84rem] font-medium transition-colors ${
                    active
                      ? 'text-[#1A365D]'
                      : 'text-[#594E43] hover:bg-[#F3EDE2] hover:text-[#1D1814]'
                  }`}
                >
                  {section.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[17px] h-[2px] bg-[#1A365D]"
                    />
                  )}
                </Link>
              );
            }

            return (
              <div
                key={section.key}
                className="relative"
                onMouseEnter={() => setOpenKey(section.key)}
                onMouseLeave={() => setOpenKey((curr) => (curr === section.key ? null : curr))}
              >
                <div className="flex items-center">
                  <Link
                    to={section.path}
                    aria-current={isRouteActive(pathname, section.path, true) ? 'page' : undefined}
                    className={`relative rounded-l-sm py-2 pl-3 pr-1 text-[0.84rem] font-medium transition-colors ${
                      active
                        ? 'text-[#1A365D]'
                        : 'text-[#594E43] hover:bg-[#F3EDE2] hover:text-[#1D1814]'
                    }`}
                  >
                    {section.label}
                  </Link>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    aria-label={`${section.label} menu`}
                    onClick={() => toggleDropdown(section.key)}
                    className={`rounded-r-sm py-2 pl-0.5 pr-2.5 text-[#6F6254] transition-colors hover:bg-[#F3EDE2] hover:text-[#1D1814] ${
                      active ? 'text-[#1A365D]' : ''
                    }`}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      className={`size-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    >
                      <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>

                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 -bottom-[17px] h-[2px] bg-[#1A365D]"
                  />
                )}

                {isOpen && (
                  <div
                    role="menu"
                    aria-label={`${section.label} submenu`}
                    className="absolute left-0 top-full pt-2"
                  >
                    <div className="w-[290px] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] p-2 shadow-[0_14px_34px_rgba(29,24,20,0.09)]">
                      <Link
                        to={section.path}
                        role="menuitem"
                        className="mb-1 flex items-center justify-between border-b border-[#EAE1D2] px-3 py-2 font-mono text-[0.66rem] font-medium tracking-[0.12em] text-[#1A365D] uppercase hover:bg-[#F3EDE2]"
                      >
                        <span>{section.label} Overview</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                      {section.children.map((child) => {
                        const childActive = isRouteActive(pathname, child.path, true);
                        return (
                          <Link
                            key={child.path}
                            to={child.path}
                            role="menuitem"
                            aria-current={childActive ? 'page' : undefined}
                            className={`block rounded-sm px-3 py-2 text-[0.84rem] transition-colors ${
                              childActive
                                ? 'bg-[#1A365D]/8 font-medium text-[#1A365D]'
                                : 'text-[#1D1814] hover:bg-[#F3EDE2]'
                            }`}
                          >
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Right utility: return to opening film + mobile toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/"
            className="hidden items-center gap-1.5 rounded-sm border border-[#DDD2BF] px-3 py-1.5 font-mono text-[0.66rem] font-medium tracking-[0.08em] text-[#594E43] uppercase transition-colors hover:border-[#1A365D]/40 hover:bg-[#F3EDE2] hover:text-[#1A365D] sm:inline-flex"
          >
            <span aria-hidden="true">←</span>
            <span>Intro Film</span>
          </Link>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex size-9 items-center justify-center rounded-sm border border-[#DDD2BF] text-[#1D1814] transition-colors hover:bg-[#F3EDE2] lg:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              className="size-4.5"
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
      </div>

      {/* Mobile collapsible navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#DDD2BF] bg-[#FBF8F3] px-5 pb-6 pt-3 lg:hidden"
        >
          <ul className="divide-y divide-[#EAE1D2]">
            {PRIMARY_NAV.map((section) => {
              const active = isRouteActive(pathname, section.path);
              const expanded = mobileExpanded === section.key;
              return (
                <li key={section.key} className="py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={section.path}
                      aria-current={isRouteActive(pathname, section.path, true) ? 'page' : undefined}
                      className={`py-2 text-[0.95rem] font-medium ${
                        active ? 'text-[#1A365D]' : 'text-[#1D1814]'
                      }`}
                    >
                      {section.label}
                    </Link>
                    {section.children.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`Toggle ${section.label} links`}
                        onClick={() =>
                          setMobileExpanded((curr) => (curr === section.key ? null : section.key))
                        }
                        className="rounded-sm p-2 text-[#594E43] hover:bg-[#F3EDE2]"
                      >
                        <svg
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          className={`size-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        >
                          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {expanded && section.children.length > 0 && (
                    <ul className="mb-2 ml-3 space-y-1 border-l border-[#DDD2BF] pl-4">
                      {section.children.map((child) => (
                        <li key={child.path}>
                          <Link
                            to={child.path}
                            aria-current={isRouteActive(pathname, child.path, true) ? 'page' : undefined}
                            className={`block py-1.5 text-[0.88rem] ${
                              isRouteActive(pathname, child.path, true)
                                ? 'font-medium text-[#1A365D]'
                                : 'text-[#594E43]'
                            }`}
                          >
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-[#DDD2BF] pt-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-mono text-[0.7rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase"
            >
              <span aria-hidden="true">←</span>
              <span>Return to Opening Film</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
