import {useCallback, useEffect, useRef, useState} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {getSortedDates, loadBriefings} from '../lib/briefingStore';
import {FINAL_HERO_CONFIG, FinalHero} from '../components/FinalHero';
import {ContinuousHeader} from '../components/continuous/ContinuousHeader';
import {
  SectionGovernance,
  SectionParliamentIntro,
  SectionPolitics,
  SectionPublicMoney,
  SectionPublicRecord,
  SectionResearch,
  SectionWhy,
} from '../components/continuous/EditorialSections';
import {EmbeddedBillTracker} from '../components/continuous/EmbeddedBillTracker';
import {EmbeddedBriefing} from '../components/continuous/EmbeddedBriefing';
import {EmbeddedExplorer} from '../components/continuous/EmbeddedExplorer';

gsap.registerPlugin(ScrollTrigger);

const SECTION_IDS = [
  'section-republic',
  'section-why',
  'section-parliament',
  'section-briefing',
  'section-explorer',
  'section-bills',
  'section-politics',
  'section-governance',
  'section-public-money',
  'section-research',
  'section-record',
];

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ContinuousLokLekha() {
  const [heroBeat, setHeroBeat] = useState<string>(FINAL_HERO_CONFIG.beats[0].label);
  const [overFilm, setOverFilm] = useState(true);
  const [activeSection, setActiveSection] = useState('section-republic');
  const [briefingDate, setBriefingDate] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('date');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
    const saved = getSortedDates(loadBriefings());
    return saved[0] ?? getTodayIso();
  });

  const lenisRef = useRef<Lenis | null>(null);
  const filmWrapperRef = useRef<HTMLDivElement>(null);

  const handleBeatChange = useCallback((label: string) => {
    setHeroBeat(label);
  }, []);

  // Unified Lenis smooth scroll across all 11 continuous chapters
  useEffect(() => {
    document.title = 'LOKLEKHA — Read the Republic';
    document.documentElement.classList.remove('platform-mode');

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 0.95,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    // If navigated with a hash (e.g., #section-briefing), scroll smoothly after layout
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      window.setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) lenis.scrollTo(el, {offset: -64, duration: 0.9});
      }, 120);
    }

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Observe whether viewport is still over Section 01 film (hides chapter pill cleanly below film)
  useEffect(() => {
    const el = filmWrapperRef.current;
    if (!el) return;
    const check = () => {
      const rect = el.getBoundingClientRect();
      setOverFilm(rect.bottom > 84);
    };
    check();
    window.addEventListener('scroll', check, {passive: true});
    window.addEventListener('resize', check, {passive: true});
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  // Active section spy (zero per-frame state writes)
  useEffect(() => {
    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (elements.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {threshold: [0.12, 0.35, 0.6], rootMargin: '-72px 0px -30% 0px'},
    );

    elements.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jumpToSection = useCallback((sectionId: string) => {
    if (sectionId === 'section-republic') {
      if (lenisRef.current) lenisRef.current.scrollTo(0, {duration: 1.15});
      else window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, {offset: -64, duration: 1.05});
    } else {
      target.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  }, []);

  const handleOpenBriefingDate = useCallback(
    (date: string) => {
      setBriefingDate(date);
      jumpToSection('section-briefing');
    },
    [jumpToSection],
  );

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0F0B08]">
      <ContinuousHeader
        activeSection={activeSection}
        overFilm={overFilm}
        onJump={jumpToSection}
      />

      {/* Film-only chapter pill + subtle scroll cue (fades cleanly away once past Section 01) */}
      <aside
        aria-live="polite"
        aria-label="Current film chapter"
        className={`pointer-events-none fixed bottom-6 right-5 z-40 transition-opacity duration-300 md:bottom-8 md:right-10 ${
          overFilm ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="luxe-pill inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 font-mono text-[0.58rem] font-medium tracking-[0.18em] text-[#F6F0E4] uppercase tabular-nums sm:text-[0.64rem] sm:tracking-[0.2em]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#E07820] shadow-[0_0_8px_rgba(224,120,32,0.85)]"
          />
          <span>{heroBeat}</span>
        </div>
      </aside>

      <main>
        {/* SECTION 01 — THE REPUBLIC (Preserved 60fps canvas scroll film) */}
        <div id="section-republic" ref={filmWrapperRef} className="w-full bg-[#0F0B08]">
          <FinalHero onBeatChange={handleBeatChange} />
        </div>

        {/* SECTION 02 — WHY LOKLEKHA EXISTS */}
        <SectionWhy onJump={jumpToSection} />

        {/* SECTION 03 — PARLIAMENT */}
        <SectionParliamentIntro onJump={jumpToSection} />

        {/* SECTION 04 — DAILY PARLIAMENT BRIEFING (Real interactive, in-page) */}
        <EmbeddedBriefing
          selectedDate={briefingDate}
          onSelectDate={setBriefingDate}
        />

        {/* SECTION 05 — PARLIAMENT EXPLORER (Real interactive, in-page) */}
        <EmbeddedExplorer onOpenBriefingDate={handleOpenBriefingDate} />

        {/* SECTION 06 — BILL TRACKER (Real interactive + in-page Bill Detail drawer) */}
        <EmbeddedBillTracker />

        {/* SECTION 07 — POLITICS */}
        <SectionPolitics />

        {/* SECTION 08 — GOVERNANCE */}
        <SectionGovernance />

        {/* SECTION 09 — PUBLIC MONEY */}
        <SectionPublicMoney />

        {/* SECTION 10 — RESEARCH AND INDIA */}
        <SectionResearch />
      </main>

      {/* SECTION 11 — THE PUBLIC RECORD (Meaningful closing finale + sources + review consoles) */}
      <SectionPublicRecord onTop={() => jumpToSection('section-republic')} />
    </div>
  );
}
