import {useEffect, useRef} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const FINAL_HERO_CONFIG = {
  frameCount: 462,
  framePath: (idx: number) => `/assets/frames/f_${String(idx).padStart(3, '0')}.webp`,
  poster: '/media/final-poster.webp',
  /** Matches CSS object-position: center 20% for exact framing parity */
  objectPositionY: 0.2,
  /** Slow cinematic pacing: 100vh stage + 1550vh pin = 1650vh total continuous video scroll */
  pinDistance: '+=1550%',
  beats: [
    {end: 0.14, label: '01 · SANSAD BHAVAN'},
    {end: 0.27, label: '02 · BHARAT GROUNDED'},
    {end: 0.43, label: '03 · CHANAKYA & THE PUSTAK'},
    {end: 0.54, label: '04 · DEV-INDIA 2047'},
    {end: 0.78, label: '05 · REPUBLIC IN MOTION'},
    {end: 1.01, label: '06 · MODERN INDIA 2047'},
  ],
} as const;

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

function getBeatLabel(progress: number): string {
  for (const beat of FINAL_HERO_CONFIG.beats) {
    if (progress < beat.end) return beat.label;
  }
  return FINAL_HERO_CONFIG.beats[FINAL_HERO_CONFIG.beats.length - 1].label;
}

/**
 * Stride-first fetch order:
 * 1) Frame 0 & final frame immediately
 * 2) Every 8th frame across the timeline (fast full-range scrub readiness)
 * 3) Every 4th frame, then every 2nd frame, then remaining odd frames
 */
function buildLoadOrder(count: number): number[] {
  const seen = new Uint8Array(count);
  const order: number[] = [];
  const push = (i: number) => {
    if (i >= 0 && i < count && !seen[i]) {
      seen[i] = 1;
      order.push(i);
    }
  };
  push(0);
  push(count - 1);
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < count; i += step) push(i);
  }
  return order;
}

/** Draw an ImageBitmap onto canvas using exact cover-fit with custom vertical anchor */
function drawCover(
  ctx: CanvasRenderingContext2D,
  bmp: ImageBitmap,
  cw: number,
  ch: number,
  posY: number,
) {
  const iw = bmp.width;
  const ih = bmp.height;
  const scale = Math.max(cw / iw, ch / ih);
  const sw = cw / scale;
  const sh = ch / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * posY;
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, cw, ch);
}

interface FinalHeroProps {
  onBeatChange?: (label: string) => void;
  onNearEndChange?: (nearEnd: boolean) => void;
  onSceneChange?: (sceneIdx: number) => void;
  onScrollProgress?: (p: number) => void;
}

export function FinalHero({
  onBeatChange,
  onNearEndChange,
  onSceneChange,
  onScrollProgress,
}: FinalHeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onBeatChange?.(FINAL_HERO_CONFIG.beats[0].label);
      return;
    }

    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) return;

    const count = FINAL_HERO_CONFIG.frameCount;
    const deviceMemory = (navigator as Navigator & {deviceMemory?: number}).deviceMemory;
    const maxDecoded = deviceMemory && deviceMemory <= 4 ? 22 : 40;
    const maxDecodeWorkers = 3;
    const maxFetchWorkers = 6;

    const blobs: (Blob | null)[] = new Array(count).fill(null);
    const bitmaps = new Map<number, ImageBitmap>();
    const decoding = new Set<number>();
    const abortController = new AbortController();

    let alive = true;
    let cw = 0;
    let ch = 0;
    let targetProgress = 0;
    let lastProgress = -1;
    let lastDrawnFrame = -1;
    let desiredFrame = 0;
    let scrollDir: 1 | -1 = 1;
    let activeDecodes = 0;
    let lastBeat = '';
    let lastNearEnd = false;
    let lastScene = -1;
    let rafId = 0;
    let dirty = true;

    const resize = () => {
      const rect = section.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(1, Math.round(rect.width * dpr));
      const nh = Math.max(1, Math.round(rect.height * dpr));
      if (nw !== cw || nh !== ch) {
        cw = nw;
        ch = nh;
        canvas.width = cw;
        canvas.height = ch;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        lastDrawnFrame = -1;
        dirty = true;
      }
    };

    const findNearestDecoded = (idx: number): number => {
      if (bitmaps.has(idx)) return idx;
      for (let d = 1; d < count; d++) {
        const hi = idx + d;
        const lo = idx - d;
        if (hi < count && bitmaps.has(hi)) return hi;
        if (lo >= 0 && bitmaps.has(lo)) return lo;
      }
      return -1;
    };

    const evictIfNeeded = () => {
      while (bitmaps.size > maxDecoded) {
        let worstKey = -1;
        let worstDist = -1;
        for (const k of bitmaps.keys()) {
          const dist = Math.abs(k - desiredFrame);
          if (dist > worstDist) {
            worstDist = dist;
            worstKey = k;
          }
        }
        if (worstKey === -1) break;
        const bmp = bitmaps.get(worstKey);
        bitmaps.delete(worstKey);
        bmp?.close();
      }
    };

    const pickNextDecode = (): number => {
      if (blobs[desiredFrame] && !bitmaps.has(desiredFrame) && !decoding.has(desiredFrame)) {
        return desiredFrame;
      }
      for (let step = 1; step <= 12; step++) {
        const ahead = desiredFrame + scrollDir * step;
        if (ahead >= 0 && ahead < count && blobs[ahead] && !bitmaps.has(ahead) && !decoding.has(ahead)) {
          return ahead;
        }
      }
      for (let step = 1; step <= 6; step++) {
        const behind = desiredFrame - scrollDir * step;
        if (behind >= 0 && behind < count && blobs[behind] && !bitmaps.has(behind) && !decoding.has(behind)) {
          return behind;
        }
      }
      return -1;
    };

    const pumpDecodes = () => {
      while (alive && activeDecodes < maxDecodeWorkers) {
        const next = pickNextDecode();
        if (next === -1) return;
        const blob = blobs[next];
        if (!blob) return;
        decoding.add(next);
        activeDecodes++;
        createImageBitmap(blob)
          .then((bmp) => {
            if (!alive) {
              bmp.close();
              return;
            }
            bitmaps.set(next, bmp);
            evictIfNeeded();
            if (
              next === desiredFrame ||
              lastDrawnFrame === -1 ||
              Math.abs(next - desiredFrame) < Math.abs(lastDrawnFrame - desiredFrame)
            ) {
              dirty = true;
            }
          })
          .catch(() => {
            // Ignore decode abort/errors on teardown
          })
          .finally(() => {
            decoding.delete(next);
            activeDecodes--;
            pumpDecodes();
          });
      }
    };

    const loadOrder = buildLoadOrder(count);
    let cursor = 0;
    const fetchWorker = async () => {
      while (alive && cursor < loadOrder.length) {
        const idx = loadOrder[cursor++];
        try {
          const res = await fetch(FINAL_HERO_CONFIG.framePath(idx), {
            signal: abortController.signal,
          });
          if (!res.ok) continue;
          const blob = await res.blob();
          if (!alive) return;
          blobs[idx] = blob;
          if (Math.abs(idx - desiredFrame) <= 12) {
            pumpDecodes();
          } else if (lastDrawnFrame === -1 && idx === 0) {
            pumpDecodes();
          }
        } catch {
          if (!alive) return;
        }
      }
    };

    for (let i = 0; i < maxFetchWorkers; i++) {
      void fetchWorker();
    }

    const renderFrame = (p: number) => {
      const idx = Math.round(clamp(p, 0, 1) * (count - 1));
      if (idx !== desiredFrame) {
        scrollDir = idx > desiredFrame ? 1 : -1;
        desiredFrame = idx;
        pumpDecodes();
        dirty = true;
      }

      if (dirty && cw > 0 && ch > 0) {
        const best = findNearestDecoded(desiredFrame);
        if (best !== -1) {
          if (best !== lastDrawnFrame) {
            const bmp = bitmaps.get(best);
            if (bmp) {
              drawCover(ctx, bmp, cw, ch, FINAL_HERO_CONFIG.objectPositionY);
              if (lastDrawnFrame === -1) canvas.style.opacity = '1';
              lastDrawnFrame = best;
            }
          }
          dirty = false;
        }
      }

      if (p !== lastProgress) {
        lastProgress = p;
        onScrollProgress?.(p);
        // Direct GPU transform write — zero React re-renders during scroll
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
        }
        const nextBeat = getBeatLabel(p);
        if (nextBeat !== lastBeat) {
          lastBeat = nextBeat;
          onBeatChange?.(nextBeat);
        }
        const sceneIdx =
          p < 0.085
            ? -1
            : p < 0.19
              ? 0
              : p < 0.3
                ? 1
                : p < 0.4
                  ? 2
                  : p < 0.49
                    ? 3
                    : p < 0.59
                      ? 4
                      : p < 0.69
                        ? 5
                        : p < 0.79
                          ? 6
                          : p < 0.89
                            ? 7
                            : p < 0.95
                              ? 8
                              : 9;
        if (sceneIdx !== lastScene) {
          lastScene = sceneIdx;
          onSceneChange?.(sceneIdx);
        }
        const nearEnd = p >= 0.9;
        if (nearEnd !== lastNearEnd) {
          lastNearEnd = nearEnd;
          onNearEndChange?.(nearEnd);
        }
      }
    };

    resize();
    lastBeat = FINAL_HERO_CONFIG.beats[0].label;
    onBeatChange?.(lastBeat);
    renderFrame(0);

    const onResize = () => resize();
    window.addEventListener('resize', onResize, {passive: true});

    // Zero extra ScrollTrigger smoothing — Lenis owns the single butter-smooth momentum curve
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: FINAL_HERO_CONFIG.pinDistance,
      pin: true,
      scrub: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        targetProgress = clamp(self.progress, 0, 1);
      },
    });

    const tick = () => {
      if (!alive) return;
      renderFrame(targetProgress);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      alive = false;
      abortController.abort();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      st.kill();
      for (const bmp of bitmaps.values()) bmp.close();
      bitmaps.clear();
    };
  }, [onBeatChange, onNearEndChange, onSceneChange, onScrollProgress]);

  return (
    <section
      ref={sectionRef}
      id="hero-stage"
      aria-label="LOKLEKHA — 60fps supersampled continuous scroll film"
      className="relative h-screen h-[100dvh] w-full overflow-hidden border-0 bg-[#0F0B08]"
    >
      {/* Instant crisp frame-0 backing while WebP frame stream warms up */}
      <img
        src={FINAL_HERO_CONFIG.poster}
        alt="Sansad Bhavan and Ashoka Stambh at golden hour"
        decoding="sync"
        fetchPriority="high"
        className="pointer-events-none absolute inset-0 block h-full w-full select-none object-cover"
        style={{objectPosition: 'center 20%'}}
      />

      {/* GPU-composited 60fps frame-sequence canvas (revealed once first bitmap paints) */}
      <canvas
        ref={canvasRef}
        id="loklekha-canvas"
        aria-label="Supersampled film from Sansad Bhavan and India map through Chanakya to 2027–2047 roadmap"
        className="relative z-10 block h-full w-full select-none border-0"
        style={{opacity: 0}}
      />

      {/* Whisper-thin 2px Tricolour-to-Gold scroll progress rule updated directly in rAF */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-[#F6F0E4]/10"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left will-change-transform"
          style={{
            transform: 'scaleX(0)',
            background: 'linear-gradient(90deg, #E07820 0%, #E9C274 52%, #1B6B3A 100%)',
          }}
        />
      </div>
    </section>
  );
}
