import {useCallback, useEffect, useRef, useState} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {AiAssistant} from '../components/AiAssistant';
import {AshokaChakra} from '../components/AshokaChakra';
import {FINAL_HERO_CONFIG, FinalHero} from '../components/FinalHero';
import {type PanelKey, VideoPanelDrawer} from '../components/video-shell/VideoPanelDrawer';

gsap.registerPlugin(ScrollTrigger);

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

interface ChapterOverlay {
  eyebrow: string;
  headline: string;
  align: 'left' | 'right';
  options: Array<{label: string; panel?: PanelKey; action?: 'top'}>;
}

/** ALL 10 LokLekha chapters staged cleanly inside the single slow 462-frame film (0% -> 100%) */
const CHAPTERS: ChapterOverlay[] = [
  {
    eyebrow: '01 · THE REPUBLIC',
    headline: 'Where India’s laws take shape.',
    align: 'left',
    options: [
      {label: 'Why LokLekha', panel: 'about'},
      {label: 'Methodology', panel: 'methodology'},
      {label: 'Sources', panel: 'sources'},
    ],
  },
  {
    eyebrow: '02 · PARLIAMENT',
    headline: 'Two Houses. Every record in view.',
    align: 'left',
    options: [
      {label: 'Lok Sabha', panel: 'lok-sabha'},
      {label: 'Rajya Sabha', panel: 'rajya-sabha'},
      {label: 'Proceedings', panel: 'proceedings'},
    ],
  },
  {
    eyebrow: '03 · DAILY PARLIAMENT BRIEFING',
    headline: 'Your Parliament. Explained.',
    align: 'right',
    options: [
      {label: 'Daily Briefing', panel: 'briefing'},
      {label: 'Debates', panel: 'debates'},
      {label: 'Questions & Answers', panel: 'questions'},
    ],
  },
  {
    eyebrow: '04 · PARLIAMENT EXPLORER',
    headline: 'Search proceedings, debates & bills.',
    align: 'left',
    options: [
      {label: 'Parliament Explorer', panel: 'explorer'},
      {label: 'Document Library', panel: 'proceedings'},
      {label: 'Questions & Answers', panel: 'questions'},
    ],
  },
  {
    eyebrow: '05 · BILL TRACKER',
    headline: 'Follow legislation from draft to Act.',
    align: 'right',
    options: [
      {label: 'Track India’s Laws', panel: 'bills'},
      {label: 'Sources', panel: 'sources'},
    ],
  },
  {
    eyebrow: '06 · POLITICS & REPRESENTATION',
    headline: 'Parties, MPs, elections & mandates.',
    align: 'left',
    options: [
      {label: 'Politics', panel: 'politics'},
      {label: 'Parliament Explorer', panel: 'explorer'},
    ],
  },
  {
    eyebrow: '07 · GOVERNANCE',
    headline: 'Ministries, policies & schemes.',
    align: 'left',
    options: [
      {label: 'Governance', panel: 'governance'},
      {label: 'Daily Briefing', panel: 'briefing'},
    ],
  },
  {
    eyebrow: '08 · PUBLIC MONEY',
    headline: 'Budgets, spending & CAG audits.',
    align: 'left',
    options: [
      {label: 'Public Money', panel: 'public-money'},
      {label: 'Sources', panel: 'sources'},
    ],
  },
  {
    eyebrow: '09 · RESEARCH & INDIA',
    headline: 'Evidence-based policy explainers.',
    align: 'left',
    options: [
      {label: 'Research & Explainers', panel: 'research'},
      {label: 'Methodology', panel: 'methodology'},
    ],
  },
  {
    eyebrow: '10 · THE PUBLIC RECORD',
    headline: 'Read the evidence. Form your view.',
    align: 'left',
    options: [
      {label: 'Sources & Transparency', panel: 'sources'},
      {label: 'About LokLekha', panel: 'about'},
      {label: 'Replay Film ↑', action: 'top'},
    ],
  },
];

const HEADER_OPTIONS: Array<{label: string; panel: PanelKey}> = [
  {label: 'Briefing', panel: 'briefing'},
  {label: 'Explorer', panel: 'explorer'},
  {label: 'Bills', panel: 'bills'},
  {label: 'Politics', panel: 'politics'},
  {label: 'Governance', panel: 'governance'},
  {label: 'Public Money', panel: 'public-money'},
  {label: 'Research', panel: 'research'},
  {label: 'Sources', panel: 'sources'},
];

// Same luxurious physical flight pace (~600px scroll runway) inside the slowed 1650vh film
const FLIGHT_END = 0.055;

interface FlightGeom {
  dx: number;
  dy: number;
  endScale: number;
}

export function VideoFirstLokLekha() {
  const [heroBeat, setHeroBeat] = useState<string>(FINAL_HERO_CONFIG.beats[0].label);
  const [sceneIdx, setSceneIdx] = useState<number>(-1);
  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const lenisRef = useRef<Lenis | null>(null);
  const headerChakraSlotRef = useRef<HTMLSpanElement>(null);
  const headerWordmarkSlotRef = useRef<HTMLSpanElement>(null);
  const flyingChakraRef = useRef<HTMLButtonElement>(null);
  const flyingWordmarkRef = useRef<HTMLButtonElement>(null);
  const mountChakraRef = useRef<HTMLSpanElement>(null);
  const mountWordmarkRef = useRef<HTMLSpanElement>(null);
  const centerSubtitleRef = useRef<HTMLParagraphElement>(null);
  const mountSubtitleRef = useRef<HTMLSpanElement>(null);
  const heroScrimRef = useRef<HTMLDivElement>(null);
  const lockupParallaxRef = useRef<HTMLDivElement>(null);
  const chapterParallaxRef = useRef<HTMLDivElement>(null);
  const keyScrollTargetRef = useRef<number | null>(null);
  const keyScrollResetTimerRef = useRef<number | null>(null);

  const wordmarkGeomRef = useRef<FlightGeom>({dx: -420, dy: -260, endScale: 0.174});
  const chakraGeomRef = useRef<FlightGeom>({dx: -540, dy: -210, endScale: 0.2895});
  const progressRef = useRef(0);

  const applyFlight = useCallback((p: number) => {
    progressRef.current = p;
    const t = smoothstep(0, FLIGHT_END, p);

    if (flyingWordmarkRef.current) {
      const {dx, dy, endScale} = wordmarkGeomRef.current;
      const s = 1 + (endScale - 1) * t;
      flyingWordmarkRef.current.style.transform = `translate3d(${(dx * t).toFixed(2)}px, ${(dy * t).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      flyingWordmarkRef.current.style.pointerEvents = t > 0.85 ? 'auto' : 'none';
      flyingWordmarkRef.current.style.cursor = t > 0.85 ? 'pointer' : 'default';
    }

    if (flyingChakraRef.current) {
      const {dx, dy, endScale} = chakraGeomRef.current;
      const s = 1 + (endScale - 1) * t;
      const deg = 60 * t;
      flyingChakraRef.current.style.transform = `translate3d(${(dx * t).toFixed(2)}px, ${(dy * t).toFixed(2)}px, 0) scale(${s.toFixed(4)}) rotate(${deg.toFixed(2)}deg)`;
      flyingChakraRef.current.style.pointerEvents = t > 0.85 ? 'auto' : 'none';
      flyingChakraRef.current.style.cursor = t > 0.85 ? 'pointer' : 'default';
    }

    const subOut = 1 - smoothstep(0.004, 0.032, p);
    if (centerSubtitleRef.current) {
      centerSubtitleRef.current.style.opacity = subOut.toFixed(4);
      centerSubtitleRef.current.style.transform = `translate3d(0, ${((1 - subOut) * -12).toFixed(1)}px, 0)`;
      centerSubtitleRef.current.style.visibility = subOut < 0.005 ? 'hidden' : 'visible';
    }

    if (heroScrimRef.current) {
      heroScrimRef.current.style.opacity = (1 - smoothstep(0.008, 0.052, p)).toFixed(4);
    }
  }, []);

  const measureFlight = useCallback(() => {
    const measurePair = (
      source: HTMLElement | null,
      target: HTMLElement | null,
      store: {current: FlightGeom},
    ) => {
      if (!source || !target) return;
      const prev = source.style.transform;
      source.style.transform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
      const sr = source.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      source.style.transform = prev;
      if (sr.width > 0 && tr.width > 0) {
        store.current = {
          dx: tr.left + tr.width * 0.5 - (sr.left + sr.width * 0.5),
          dy: tr.top + tr.height * 0.5 - (sr.top + sr.height * 0.5),
          endScale: tr.width / sr.width,
        };
      }
    };
    measurePair(flyingWordmarkRef.current, headerWordmarkSlotRef.current, wordmarkGeomRef);
    measurePair(flyingChakraRef.current, headerChakraSlotRef.current, chakraGeomRef);
    applyFlight(progressRef.current);
  }, [applyFlight]);

  const handleBeatChange = useCallback((label: string) => setHeroBeat(label), []);
  const handleSceneChange = useCallback((idx: number) => setSceneIdx(idx), []);
  const handleParallaxChange = useCallback((nx: number, ny: number, velocity: number) => {
    // Fade lockup parallax smoothly to zero as it docks into the header slot so the navbar stays pixel-locked
    if (lockupParallaxRef.current) {
      const lockupFactor = 1 - smoothstep(0, FLIGHT_END, progressRef.current);
      const lx = nx * 9 * lockupFactor;
      const ly = (ny * 6 - velocity * 14) * lockupFactor;
      lockupParallaxRef.current.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;
    }
    if (chapterParallaxRef.current) {
      const cx = nx * 12;
      const cy = ny * 7 - velocity * 20;
      chapterParallaxRef.current.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    }
  }, []);

  useEffect(() => {
    measureFlight();
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) measureFlight();
    });
    const onResize = () => measureFlight();
    window.addEventListener('resize', onResize, {passive: true});
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, [measureFlight]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      if (mountChakraRef.current) {
        gsap.fromTo(
          mountChakraRef.current,
          {opacity: 0, scale: 0.84, rotate: -18},
          {opacity: 1, scale: 1, rotate: 0, duration: 1.15, delay: 0.08, ease: 'power3.out'},
        );
      }
      if (mountWordmarkRef.current) {
        gsap.fromTo(
          mountWordmarkRef.current,
          {opacity: 0, y: 20},
          {opacity: 1, y: 0, duration: 1.0, ease: 'power3.out'},
        );
      }
      if (mountSubtitleRef.current) {
        gsap.fromTo(
          mountSubtitleRef.current,
          {opacity: 0, y: 14},
          {opacity: 1, y: 0, duration: 0.95, delay: 0.16, ease: 'power3.out'},
        );
      }
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    document.title = 'LOKLEKHA — Read the Republic';
    document.documentElement.classList.remove('platform-mode');
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Deliberately calm, silk-slow wheel feel matching the theatrical 1650vh runway
    const lenis = new Lenis({
      lerp: 0.075,
      wheelMultiplier: 0.78,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const onTick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activePanel || aiOpen) {
      lenisRef.current?.stop();
      document.body.style.overflow = 'hidden';
      keyScrollTargetRef.current = null;
    } else {
      lenisRef.current?.start();
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [activePanel, aiOpen]);

  // Smooth keyboard frame scrubbing when hero is active and no overlay/input is focused
  useEffect(() => {
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (activePanel || aiOpen || menuOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditable(e.target) || isEditable(document.activeElement)) return;

      let dir: 1 | -1 | 0 = 0;
      let fraction = 0.024; // ~11 frames per arrow press

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        dir = 1;
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        dir = -1;
      } else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        dir = 1;
        fraction = 0.055; // ~25 frames per page/space press
      } else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        dir = -1;
        fraction = 0.055;
      }

      if (dir === 0) return;

      // Let focused buttons handle Space normally
      if (e.key === ' ' && document.activeElement instanceof HTMLButtonElement) return;

      e.preventDefault();
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) return;

      const base = keyScrollTargetRef.current ?? window.scrollY;
      const next = clamp(base + dir * maxScroll * fraction, 0, maxScroll);
      keyScrollTargetRef.current = next;

      if (lenisRef.current) {
        lenisRef.current.scrollTo(next, {duration: 0.65});
      } else {
        window.scrollTo({top: next, behavior: 'smooth'});
      }

      if (keyScrollResetTimerRef.current) {
        window.clearTimeout(keyScrollResetTimerRef.current);
      }
      keyScrollResetTimerRef.current = window.setTimeout(() => {
        keyScrollTargetRef.current = null;
      }, 720);
    };

    const onWheelOrTouch = () => {
      keyScrollTargetRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheelOrTouch, {passive: true});
    window.addEventListener('touchstart', onWheelOrTouch, {passive: true});
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheelOrTouch);
      window.removeEventListener('touchstart', onWheelOrTouch);
      if (keyScrollResetTimerRef.current) {
        window.clearTimeout(keyScrollResetTimerRef.current);
      }
    };
  }, [activePanel, aiOpen, menuOpen]);

  const scrollTop = useCallback(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, {duration: 1.8});
    else window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const openPanel = useCallback((panel: PanelKey) => {
    setMenuOpen(false);
    setActivePanel(panel);
  }, []);

  const chapter = sceneIdx >= 0 ? CHAPTERS[sceneIdx] : null;

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#0F0B08]">
      {/* Minimal borderless top bar floating transparently over the film */}
      <header className="fixed inset-x-0 top-0 z-50 border-none bg-transparent text-[#F6F0E4]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0F0B08]/62 via-[#0F0B08]/24 to-transparent"
        />
        <div
          className="relative mx-auto flex h-16 max-w-[1920px] items-center justify-between gap-4 px-5 md:h-[4.25rem] md:px-10"
          style={{textShadow: '0 2px 12px rgba(15,11,8,0.88), 0 1px 3px rgba(15,11,8,0.78)'}}
        >
          {/* Invisible exact-pixel geometry target slots for BOTH flying Chakra & flying LOKLEKHA */}
          <div
            className="pointer-events-none flex shrink-0 select-none items-center gap-2.5 opacity-0"
            aria-hidden="true"
          >
            <span ref={headerChakraSlotRef} className="inline-block size-5 shrink-0 md:size-[22px]" />
            <span
              ref={headerWordmarkSlotRef}
              className="inline-block font-serif text-[1.15rem] font-medium uppercase leading-[0.92] tracking-[0.24em] md:text-[1.28rem]"
              style={{marginRight: '-0.24em'}}
            >
              LOKLEKHA
            </span>
          </div>

          <nav aria-label="Platform sections" className="hidden items-center gap-4 lg:flex xl:gap-5">
            {HEADER_OPTIONS.map((item) => (
              <button
                key={item.panel}
                type="button"
                onClick={() => openPanel(item.panel)}
                className="font-mono text-[0.6rem] font-medium tracking-[0.13em] text-[#F7F2E8]/95 uppercase transition-colors hover:text-[#E9C274]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9C274]/70 bg-gradient-to-r from-[#E07820]/85 via-[#C99A45]/80 to-[#1B6B3A]/85 px-3 py-1 font-mono text-[0.58rem] font-semibold tracking-[0.12em] text-[#FFFBF4] uppercase shadow-[0_2px_14px_rgba(212,162,76,0.35)] transition-transform hover:scale-[1.03]"
            >
              <span aria-hidden="true">✦</span>
              <span>AI Assistance</span>
            </button>
          </nav>

          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="luxe-pill inline-flex size-9 items-center justify-center rounded-sm text-[#F6F0E4] lg:hidden"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="size-4" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>

        {menuOpen && (
          <div className="mx-5 rounded-sm border border-[#E9C274]/30 bg-[#0F0B08]/92 p-3 backdrop-blur-md lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {HEADER_OPTIONS.map((item) => (
                <button
                  key={item.panel}
                  type="button"
                  onClick={() => openPanel(item.panel)}
                  className="rounded-sm px-3 py-2.5 text-left font-mono text-[0.68rem] tracking-[0.12em] text-[#F6F0E4]/92 uppercase hover:bg-white/10 hover:text-[#E9C274]"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAiOpen(true);
                }}
                className="col-span-2 mt-1 rounded-sm border border-[#E9C274]/55 bg-gradient-to-r from-[#E07820]/80 to-[#1B6B3A]/80 px-3 py-2.5 text-center font-mono text-[0.68rem] font-semibold tracking-[0.12em] text-[#FFFBF4] uppercase"
              >
                ✦ Ask AI Assistance
              </button>
            </div>
          </div>
        )}
      </header>

      {/* THE ENTIRE WEBSITE: Scroll ends strictly when the unified 462-frame film ends! */}
      <main>
        <FinalHero
          interactive={!activePanel && !aiOpen && !menuOpen}
          onBeatChange={handleBeatChange}
          onSceneChange={handleSceneChange}
          onScrollProgress={applyFlight}
          onParallaxChange={handleParallaxChange}
        />
      </main>

      {/* Soft centered scrim behind opening lockup */}
      <div
        ref={heroScrimRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-20 transition-opacity duration-300 ${
          activePanel ? 'opacity-0' : ''
        }`}
        style={{
          background:
            'radial-gradient(ellipse 58% 42% at 50% 48%, rgba(15,11,8,0.52) 0%, rgba(15,11,8,0.22) 52%, transparent 82%)',
        }}
      />

      {/* SINGLE flying Ashoka Chakra + SINGLE flying LOKLEKHA */}
      <div
        ref={lockupParallaxRef}
        className={`pointer-events-none fixed inset-0 z-[55] flex flex-col items-center justify-start pt-[29vh] will-change-transform sm:pt-[31vh] md:pt-[33vh] ${
          activePanel ? 'hidden' : ''
        }`}
      >
        <button
          ref={flyingChakraRef}
          type="button"
          onClick={scrollTop}
          aria-label="Ashoka Chakra — scroll to start"
          className="mb-3 inline-flex origin-center border-none bg-transparent p-0 will-change-transform md:mb-3.5"
          style={{pointerEvents: 'none'}}
        >
          <span ref={mountChakraRef} className="inline-flex">
            <AshokaChakra
              detailed
              strokeWidth={1.1}
              className="size-14 text-[#F2D38E] drop-shadow-[0_6px_22px_rgba(0,0,0,0.72)] sm:size-[66px] md:size-[76px]"
            />
          </span>
        </button>

        <button
          ref={flyingWordmarkRef}
          type="button"
          onClick={scrollTop}
          aria-label="LOKLEKHA — Read the Republic"
          className="origin-center whitespace-nowrap border-none bg-transparent p-0 font-serif text-[clamp(2.65rem,9.2vw,8.2rem)] font-medium uppercase leading-[0.92] tracking-[0.14em] text-[#F7F2E8] will-change-transform sm:tracking-[0.24em]"
          style={{
            marginRight: '-0.24em',
            textShadow: '0 6px 32px rgba(0,0,0,0.62), 0 2px 12px rgba(15,11,8,0.75)',
            pointerEvents: 'none',
          }}
        >
          <span ref={mountWordmarkRef} className="inline-block">
            LOKLEKHA
          </span>
        </button>

        <p ref={centerSubtitleRef} className="mt-3 will-change-[transform,opacity]">
          <span
            ref={mountSubtitleRef}
            className="inline-block font-sans text-[0.72rem] font-medium uppercase tracking-[0.34em] text-[#F8E6BA] sm:text-[0.86rem] sm:tracking-[0.42em]"
            style={{
              marginRight: '-0.42em',
              textShadow: '0 2px 14px rgba(0,0,0,0.72), 0 1px 4px rgba(15,11,8,0.65)',
            }}
          >
            READ THE REPUBLIC
          </span>
        </p>
      </div>

      {/* Feather-soft corner scrim behind current chapter overlay */}
      {chapter && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[40vh] transition-opacity duration-500 ${
            activePanel ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            background:
              chapter.align === 'right'
                ? 'radial-gradient(ellipse 58% 68% at 88% 92%, rgba(15,11,8,0.68) 0%, rgba(15,11,8,0.28) 54%, transparent 100%)'
                : 'radial-gradient(ellipse 62% 68% at 14% 92%, rgba(15,11,8,0.68) 0%, rgba(15,11,8,0.28) 54%, transparent 100%)',
          }}
        />
      )}

      {/* Subtle scroll cue ONLY during opening frame before Chapter 01 appears */}
      {!chapter && !activePanel && (
        <div className="pointer-events-none fixed inset-x-0 bottom-14 z-30 flex justify-center sm:bottom-6">
          <span
            className="font-mono text-[0.58rem] font-medium tracking-[0.26em] text-[#F6F0E4]/80 uppercase"
            style={{textShadow: '0 2px 12px rgba(0,0,0,0.85)'}}
          >
            Scroll slowly to explore ↓
          </span>
        </div>
      )}

      {/* All 10 Chapters glide cleanly ON the video across 0% -> 100% */}
      {chapter && (
        <section
          aria-live="polite"
          aria-label={chapter.eyebrow}
          className={`pointer-events-none fixed inset-x-0 bottom-14 z-30 transition-opacity duration-300 ${
            chapter.align === 'right' ? 'md:bottom-14' : 'md:bottom-9'
          } ${activePanel ? 'opacity-0' : 'opacity-100'}`}
        >
          <div
            className={`mx-auto flex max-w-[1920px] px-5 md:px-10 ${
              chapter.align === 'right' ? 'justify-end text-right' : 'justify-start text-left'
            }`}
          >
            <div ref={chapterParallaxRef} className="will-change-transform">
              <div key={sceneIdx} className="pointer-events-auto max-w-[640px] animate-fade-in">
              <p
                className="font-mono text-[0.6rem] font-medium tracking-[0.22em] text-[#E9C274] uppercase md:text-[0.64rem]"
                style={{textShadow: '0 2px 14px rgba(0,0,0,0.85)'}}
              >
                {chapter.eyebrow}
              </p>
              <h2
                className="mt-1 font-serif text-[clamp(1.65rem,3.1vw,2.65rem)] font-medium leading-[1.08] text-[#F7F2E8]"
                style={{textShadow: '0 4px 26px rgba(0,0,0,0.78), 0 1px 6px rgba(0,0,0,0.7)'}}
              >
                {chapter.headline}
              </h2>

              <div
                className={`mt-3.5 flex flex-wrap gap-2 ${
                  chapter.align === 'right' ? 'justify-end' : 'justify-start'
                }`}
              >
                {chapter.options.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      if (opt.action === 'top') scrollTop();
                      else if (opt.panel) openPanel(opt.panel);
                    }}
                    className="luxe-pill inline-flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 font-mono text-[0.6rem] font-medium tracking-[0.12em] text-[#F6F0E4] uppercase transition-colors hover:border-[#E9C274]/80 hover:bg-[#1E1610]/85 hover:text-[#E9C274]"
                  >
                    <span>{opt.label}</span>
                    {opt.panel && <span aria-hidden="true" className="text-[#E9C274]">↗</span>}
                  </button>
                ))}
              </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Quiet bottom-right film chapter pill */}
      <aside
        aria-label="Current film chapter"
        className={`pointer-events-none fixed bottom-4 right-5 z-30 transition-opacity duration-300 md:bottom-5 md:right-10 ${
          activePanel ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="luxe-pill inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[0.52rem] font-medium tracking-[0.2em] text-[#F6F0E4]/90 uppercase tabular-nums">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#E07820] shadow-[0_0_6px_rgba(224,120,32,0.85)]"
          />
          <span>{heroBeat}</span>
        </div>
      </aside>

      {/* Slide-over interactive drawer for any clicked chapter button */}
      <VideoPanelDrawer
        panel={activePanel}
        onSelectPanel={setActivePanel}
        onOpenAi={() => setAiOpen(true)}
        onClose={() => setActivePanel(null)}
      />

      {/* Golden-ivory tricolour AI Assistance modal grounded in live SQLite archive */}
      <AiAssistant
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onOpenBriefingDate={(date) => {
          const url = new URL(window.location.href);
          url.searchParams.set('date', date);
          window.history.replaceState({}, '', url.toString());
          setActivePanel('briefing');
        }}
      />
    </div>
  );
}
