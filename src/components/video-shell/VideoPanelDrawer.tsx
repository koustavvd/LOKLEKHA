import {useEffect, useRef, useState} from 'react';
import {PRIMARY_NAV} from '../../data/navigation';
import {Link} from '../../lib/router';
import {AshokaChakra} from '../AshokaChakra';
import {BillTrackerPage} from '../../pages/BillTrackerPage';
import {DailyBriefingPage} from '../../pages/DailyBriefingPage';
import {InstitutionPage} from '../../pages/InstitutionPage';
import {ParliamentExplorerPage} from '../../pages/ParliamentExplorerPage';
import {ParliamentSubPage} from '../../pages/ParliamentSubPage';
import {SectionPage} from '../../pages/SectionPage';

export type PanelKey =
  | 'briefing'
  | 'explorer'
  | 'lok-sabha'
  | 'rajya-sabha'
  | 'proceedings'
  | 'debates'
  | 'questions'
  | 'bills'
  | 'politics'
  | 'governance'
  | 'public-money'
  | 'research'
  | 'about'
  | 'methodology'
  | 'sources';

const PANEL_LABELS: Record<PanelKey, string> = {
  briefing: 'Daily Parliament Briefing',
  explorer: 'Parliament Explorer',
  'lok-sabha': 'Lok Sabha',
  'rajya-sabha': 'Rajya Sabha',
  proceedings: 'Proceedings & Document Library',
  debates: 'Debates & Proceedings',
  questions: 'Questions & Answers',
  bills: 'Bill Tracker',
  politics: 'Politics & Representation',
  governance: 'Governance & Ministries',
  'public-money': 'Public Money & Audits',
  research: 'Research & Explainers',
  about: 'About LokLekha',
  methodology: 'Methodology & Neutrality',
  sources: 'Source Transparency',
};

const QUICK_TABS: Array<{key: PanelKey; label: string}> = [
  {key: 'briefing', label: 'Briefing'},
  {key: 'explorer', label: 'Explorer'},
  {key: 'bills', label: 'Bills'},
  {key: 'politics', label: 'Politics'},
  {key: 'governance', label: 'Governance'},
  {key: 'public-money', label: 'Public Money'},
  {key: 'research', label: 'Research'},
  {key: 'sources', label: 'Sources'},
];

interface VideoPanelDrawerProps {
  panel: PanelKey | null;
  onSelectPanel: (panel: PanelKey) => void;
  onOpenAi?: () => void;
  onClose: () => void;
}

const CLOSE_MS = 220;

export function VideoPanelDrawer({
  panel,
  onSelectPanel,
  onOpenAi,
  onClose,
}: VideoPanelDrawerProps) {
  const [renderedPanel, setRenderedPanel] = useState<PanelKey | null>(panel);
  const [closing, setClosing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (panel) {
      setRenderedPanel(panel);
      setClosing(false);
      return;
    }
    if (!renderedPanel) return;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRenderedPanel(null);
      setClosing(false);
    }, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [panel, renderedPanel]);

  useEffect(() => {
    if (renderedPanel && scrollRef.current) {
      scrollRef.current.scrollTo({top: 0, behavior: 'auto'});
    }
  }, [renderedPanel]);

  useEffect(() => {
    if (!renderedPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [renderedPanel, onClose]);

  if (!renderedPanel) return null;

  const renderContent = () => {
    switch (renderedPanel) {
      case 'briefing':
        return <DailyBriefingPage />;
      case 'explorer':
        return <ParliamentExplorerPage />;
      case 'lok-sabha':
        return <ParliamentSubPage mode="lok-sabha" />;
      case 'rajya-sabha':
        return <ParliamentSubPage mode="rajya-sabha" />;
      case 'proceedings':
        return <ParliamentSubPage mode="proceedings" />;
      case 'debates':
        return <ParliamentSubPage mode="debates" />;
      case 'questions':
        return <ParliamentSubPage mode="questions" />;
      case 'bills':
        return <BillTrackerPage />;
      case 'politics':
        return <SectionPage section={PRIMARY_NAV.find((s) => s.key === 'politics')!} />;
      case 'governance':
        return <SectionPage section={PRIMARY_NAV.find((s) => s.key === 'governance')!} />;
      case 'public-money':
        return <SectionPage section={PRIMARY_NAV.find((s) => s.key === 'public-money')!} />;
      case 'research':
        return <SectionPage section={PRIMARY_NAV.find((s) => s.key === 'research')!} />;
      case 'about':
        return <InstitutionPage kind="about" />;
      case 'methodology':
        return <InstitutionPage kind="methodology" />;
      case 'sources':
        return <InstitutionPage kind="sources" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={PANEL_LABELS[renderedPanel]}
      data-lenis-prevent
      className={`loklekha-glass-backdrop fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4 md:p-6 lg:p-8 ${
        closing ? 'is-closing' : 'is-open'
      }`}
      onClick={onClose}
    >
      {/* Centered smoked-amber glass overlay — full-width with balanced margins over the blurred hero */}
      <div
        data-lenis-prevent
        className={`loklekha-glass-overlay loklekha-glass-panel flex h-full w-full max-w-[1440px] flex-col overflow-hidden rounded-none border border-[rgba(212,175,55,0.22)] text-[#F5EFE4] sm:rounded-[6px] ${
          closing ? 'is-closing' : 'is-open'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar — smoked amber glass locked above scrollable content */}
        <div className="shrink-0 border-b border-[rgba(212,175,55,0.2)] bg-[rgba(18,13,9,0.52)]">
          <div
            aria-hidden="true"
            className="h-[2px] w-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(224,120,32,0.92) 0%, rgba(229,169,60,0.96) 50%, rgba(46,138,86,0.9) 100%)',
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 md:px-9">
            <div className="flex min-w-0 items-center gap-2.5">
              <AshokaChakra className="size-5 shrink-0 text-[#E5A93C] drop-shadow-[0_0_8px_rgba(229,169,60,0.35)]" strokeWidth={1.3} />
              <span className="font-serif text-[1.12rem] font-medium tracking-[0.16em] uppercase text-[#F5EFE4]">
                LokLekha
              </span>
              <span className="text-[rgba(212,175,55,0.45)]">/</span>
              <span className="truncate font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[#C8B9A6]">
                {PANEL_LABELS[renderedPanel]}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {onOpenAi && (
                <button
                  type="button"
                  onClick={onOpenAi}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#E5A93C]/80 bg-gradient-to-b from-[#EFC061] to-[#C88424] px-3.5 py-1.5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-[#140F0B] shadow-[0_2px_16px_rgba(229,169,60,0.28)] transition-all hover:brightness-105"
                >
                  <span aria-hidden="true">✦</span>
                  <span>Ask AI</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel and return to film"
                className="rounded-sm border border-[rgba(212,175,55,0.26)] bg-[rgba(245,239,228,0.06)] px-3.5 py-1.5 font-mono text-[0.63rem] font-medium uppercase tracking-[0.1em] text-[#F5EFE4] transition-colors hover:border-[#E5A93C]/70 hover:bg-[rgba(229,169,60,0.12)] hover:text-[#E5A93C]"
              >
                Back to Film ✕
              </button>
            </div>
          </div>

          {/* Quick switcher tabs */}
          <div className="overflow-x-auto border-t border-[rgba(212,175,55,0.14)] px-5 md:px-9">
            <div className="flex min-w-max items-center gap-6">
              {QUICK_TABS.map((t) => {
                const active = renderedPanel === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onSelectPanel(t.key)}
                    className={`border-b-2 py-2.5 font-mono text-[0.62rem] font-medium uppercase tracking-[0.13em] transition-colors ${
                      active
                        ? 'border-[#E5A93C] text-[#E5A93C]'
                        : 'border-transparent text-[#C8B9A6] hover:text-[#F5EFE4]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable module content */}
        <div
          ref={scrollRef}
          data-lenis-prevent
          className="loklekha-glass-scroll flex-1 overflow-y-auto px-5 py-8 md:px-10 md:py-10"
        >
          <div key={renderedPanel} className="loklekha-glass-content mx-auto max-w-[1260px]">
            {renderContent()}

            {/* Subtle internal editorial footer */}
            <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(212,175,55,0.2)] pt-6 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#C8B9A6]">
              <span>Independent · Non-Partisan · Zero Fabricated Records</span>
              <div className="flex flex-wrap gap-5">
                <button
                  type="button"
                  onClick={() => onSelectPanel('about')}
                  className="transition-colors hover:text-[#E5A93C]"
                >
                  About
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPanel('methodology')}
                  className="transition-colors hover:text-[#E5A93C]"
                >
                  Methodology
                </button>
                <Link to="/today/parliament/admin" className="transition-colors hover:text-[#E5A93C]">
                  Briefing Console
                </Link>
                <Link to="/bills/review" className="transition-colors hover:text-[#E5A93C]">
                  Bill Console
                </Link>
                <Link to="/ops" className="transition-colors hover:text-[#E5A93C]">
                  Data Ops
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
