import {useEffect} from 'react';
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

export function VideoPanelDrawer({
  panel,
  onSelectPanel,
  onOpenAi,
  onClose,
}: VideoPanelDrawerProps) {
  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, onClose]);

  if (!panel) return null;

  const renderContent = () => {
    switch (panel) {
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
      aria-label={PANEL_LABELS[panel]}
      data-lenis-prevent
      className="fixed inset-0 z-[70] flex justify-end bg-[#0F0B08]/62 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="flex h-full w-full max-w-[1120px] flex-col bg-[#FBF8F3] text-[#1D1814] shadow-[-16px_0_50px_rgba(0,0,0,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside drawer — stays locked while scrolling panel content */}
        <div className="shrink-0 border-b border-[#DDD2BF] bg-[#FBF8F3]">
          <div
            aria-hidden="true"
            className="h-[2px] w-full"
            style={{
              background:
                'linear-gradient(90deg, #B85D16 0%, #C99A45 50%, #22543D 100%)',
            }}
          />
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 md:px-8">
            <div className="flex items-center gap-2.5">
              <AshokaChakra className="size-5 text-[#1A365D]" strokeWidth={1.35} />
              <span className="font-serif text-[1.1rem] font-semibold tracking-[0.14em] uppercase text-[#1D1814]">
                LokLekha
              </span>
              <span className="text-[#BFB097]">/</span>
              <span className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[#594E43]">
                {PANEL_LABELS[panel]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onOpenAi && (
                <button
                  type="button"
                  onClick={onOpenAi}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4A24C] bg-gradient-to-b from-[#FFF7E6] to-[#F3E2BC] px-3 py-1.5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-[#B85D16] transition-colors hover:brightness-98"
                >
                  <span aria-hidden="true">✦</span>
                  <span>Ask AI</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel and return to film"
                className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-3 py-1.5 font-mono text-[0.64rem] font-medium uppercase tracking-[0.1em] text-[#1D1814] transition-colors hover:border-[#1A365D]/40 hover:text-[#1A365D]"
              >
                Back to Film ✕
              </button>
            </div>
          </div>

          {/* Quick switcher tabs inside the drawer */}
          <div className="overflow-x-auto border-t border-[#EAE1D2] px-5 md:px-8">
            <div className="flex min-w-max items-center gap-5">
              {QUICK_TABS.map((t) => {
                const active = panel === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onSelectPanel(t.key)}
                    className={`border-b-2 py-2.5 font-mono text-[0.62rem] font-medium uppercase tracking-[0.12em] transition-colors ${
                      active
                        ? 'border-[#1A365D] text-[#1A365D]'
                        : 'border-transparent text-[#6F6254] hover:text-[#1D1814]'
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
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 py-8 md:px-9 md:py-10"
        >
          {renderContent()}

          {/* Subtle internal editorial footer */}
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#DDD2BF] pt-6 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#6F6254]">
            <span>Independent · Non-Partisan · Zero Fabricated Records</span>
            <div className="flex flex-wrap gap-5">
              <button type="button" onClick={() => onSelectPanel('about')} className="hover:text-[#1A365D]">
                About
              </button>
              <button type="button" onClick={() => onSelectPanel('methodology')} className="hover:text-[#1A365D]">
                Methodology
              </button>
              <Link to="/today/parliament/admin" className="hover:text-[#1A365D]">
                Briefing Console
              </Link>
              <Link to="/bills/review" className="hover:text-[#1A365D]">
                Bill Console
              </Link>
              <Link to="/ops" className="hover:text-[#1A365D]">
                Data Ops
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
