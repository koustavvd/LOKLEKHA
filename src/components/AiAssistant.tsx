import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import {type AssistantResponse, askAssistant} from '../lib/apiClient';
import {Link} from '../lib/router';
import {AshokaChakra} from './AshokaChakra';
import {LotusCanvas} from './LotusCanvas';

/** Safely convert Markdown links [label](https://...) and bare URLs into real clickable <a> tags */
function renderTextWithLinks(text: string): ReactNode[] {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s),;]+)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  let keyIdx = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > lastIndex) {
      parts.push(text.slice(lastIndex, m.index));
    }
    const label = m[1] || m[3];
    const href = m[2] || m[3];
    parts.push(
      <a
        key={`lnk-${keyIdx++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#1A365D] underline decoration-[#1A365D]/40 underline-offset-4 hover:decoration-[#1A365D]"
      >
        {label}
      </a>,
    );
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

type AssistantCategory = 'all' | 'lok-sabha' | 'bills' | 'elections' | 'parliament';

function FlagMiniIcon() {
  return (
    <svg viewBox="0 0 18 12" className="h-[11px] w-[16px] shrink-0 rounded-[1.5px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)]" aria-hidden="true">
      <rect width="18" height="4" fill="#F07B1E" />
      <rect y="4" width="18" height="4" fill="#FFFFFF" />
      <rect y="8" width="18" height="4" fill="#138808" />
      <circle cx="9" cy="6" r="1.45" fill="none" stroke="#1A365D" strokeWidth="0.55" />
    </svg>
  );
}

function ScrollMiniIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" aria-hidden="true">
      <path d="M4.5 2.5h8a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 3 12.5V4a1.5 1.5 0 0 1 1.5-1.5Z" fill="#E8CFA0" stroke="#9B7132" strokeWidth="1" />
      <path d="M5.5 6h5.5M5.5 8.5h5.5M5.5 11h3.5" stroke="#8C6226" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function BallotMiniIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" aria-hidden="true">
      <rect x="2.5" y="7" width="11" height="6.5" rx="1" fill="#6D9DC5" stroke="#2D5A82" strokeWidth="1" />
      <path d="M5 7h6" stroke="#1A365D" strokeWidth="1.2" />
      <rect x="6" y="2.2" width="4" height="5" rx="0.4" fill="#FFF9EC" stroke="#B68B4C" strokeWidth="0.9" transform="rotate(-10 8 4.7)" />
    </svg>
  );
}

function ParliamentMiniIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" aria-hidden="true">
      <path d="M2 13h12M3 12.5V7.5M5.5 12.5V7.5M8 12.5V7.5M10.5 12.5V7.5M13 12.5V7.5" stroke="#5E5247" strokeWidth="1" strokeLinecap="round" />
      <path d="M2 7.5h12L8 3.2 2 7.5Z" fill="#C4B6A4" stroke="#5E5247" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M8 3.2V1.8" stroke="#8F641B" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

const CATEGORY_TABS: Array<{
  key: AssistantCategory;
  label: string;
  sample: string;
  icon: () => React.ReactNode;
}> = [
  {key: 'lok-sabha', label: 'Lok Sabha', sample: 'Railway questions', icon: FlagMiniIcon},
  {key: 'bills', label: 'Bills & Policies', sample: 'Delimitation Bill 2026', icon: ScrollMiniIcon},
  {key: 'elections', label: 'Elections', sample: 'Delimitation', icon: BallotMiniIcon},
  {key: 'parliament', label: 'Parliament', sample: '2026-12-03 briefing', icon: ParliamentMiniIcon},
];

const QUICK_PROMPTS = [
  'Delimitation Bill 2026',
  'National Anti-Doping Bill',
  'Railway questions',
  'Energy committee report',
  '2026-12-03 briefing',
  '18th Lok Sabha session 9',
];

function confidenceTone(pill: string): string {
  if (pill.includes('GOOGLE SEARCH')) {
    return 'border-[#1A365D]/40 bg-[#1A365D]/10 text-[#1A365D]';
  }
  if (pill.includes('GENERAL KNOWLEDGE')) {
    return 'border-[#B85D16]/40 bg-[#B85D16]/10 text-[#8C450E]';
  }
  if (pill.includes('ARCHIVE-GROUNDED') || pill.includes('VERIFIED DB')) {
    return 'border-[#22543D]/40 bg-[#22543D]/12 text-[#173A29]';
  }
  if (pill === 'NOT FOUND' || pill === 'NOT IN ARCHIVE') {
    return 'border-[#8B2635]/35 bg-[#8B2635]/10 text-[#7A1E2C]';
  }
  return 'border-[#8F641B]/40 bg-[#C99A45]/15 text-[#6D4B13]';
}

function statusTone(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('both houses') || s.includes('assent') || s.includes('enacted')) {
    return 'border-[#22543D]/35 bg-[#22543D]/10 text-[#1D4733]';
  }
  if (s.includes('rajya sabha') || s.includes('withdrawn') || s.includes('rejected')) {
    return 'border-[#8B2635]/35 bg-[#8B2635]/10 text-[#7A1E2C]';
  }
  if (s.includes('lok sabha')) {
    return 'border-[#1A365D]/35 bg-[#1A365D]/10 text-[#1A365D]';
  }
  return 'border-[#B85D16]/35 bg-[#B85D16]/10 text-[#8C450E]';
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AiAssistantProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onOpenBriefingDate?: (date: string) => void;
}

export function AiAssistant({
  open,
  initialQuery = '',
  onClose,
  onOpenBriefingDate,
}: AiAssistantProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<AssistantCategory>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssistantResponse | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  const runSearch = useCallback(async (q: string, cat: AssistantCategory) => {
    const trimmed = q.trim();
    if (!trimmed && cat === 'all') return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++reqIdRef.current;

    setLoading(true);
    setError(null);
    setVoiceNotice(null);

    try {
      const data = await askAssistant(trimmed, cat, controller.signal);
      if (reqId !== reqIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (controller.signal.aborted || reqId !== reqIdRef.current) return;
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to reach AI Assistance backend.');
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && initialQuery.trim()) {
      setQuery(initialQuery);
      void runSearch(initialQuery, category);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuery]);

  const handleVoice = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setVoiceNotice('Voice input is not supported in this browser. Type your question instead.');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      setListening(true);
      setVoiceNotice(null);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) {
          setQuery(transcript);
          void runSearch(transcript, category);
        }
      };
      rec.onerror = () => setVoiceNotice('Could not capture voice input. Try typing your query.');
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNotice('Voice recognition unavailable.');
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LokLekha AI Assistance"
      data-lenis-prevent
      className="fixed inset-0 z-[80] flex flex-col items-center justify-start overflow-y-auto bg-[#0C0704] px-3 pb-10 pt-8 sm:px-6 sm:pt-12"
      onClick={onClose}
    >
      {/* Live interactive 3D Golden Sacred Lotus reflecting mouse, trackpad & arrow/WASD keys */}
      <LotusCanvas />

      <div
        data-lenis-prevent
        className="relative z-10 w-full max-w-[1060px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top subtle utility bar */}
        <div className="mb-10 flex items-center justify-between sm:mb-12">
          <span className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-[#E9C274]/85">
            LokLekha Archive Intelligence · Source-Grounded Answers
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistance"
            className="rounded-sm border border-[#E9C274]/35 bg-[#1A130D]/90 px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[#F6F0E4] transition-colors hover:border-[#E9C274] hover:text-[#E9C274]"
          >
            Close ✕
          </button>
        </div>

        {/* === EXACT REFERENCE ORNAMENTAL SEARCH ASSEMBLY === */}
        <div className="relative mx-auto w-full pt-12 sm:pt-10">
          {/* Warm golden ambient halo behind the whole bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -bottom-4 top-8 rounded-full opacity-55 blur-2xl"
            style={{
              background:
                'radial-gradient(ellipse 68% 60% at 14% 38%, rgba(247,204,112,0.52) 0%, rgba(212,162,76,0.18) 45%, transparent 72%), radial-gradient(ellipse 52% 46% at 62% 72%, rgba(224,158,64,0.28) 0%, transparent 70%)',
            }}
          />

          {/* 4 Separate Floating Category Pill Buttons hovering cleanly above the bar */}
          <div
            role="tablist"
            aria-label="Filter AI Assistance scope"
            className="relative z-20 mb-2 flex flex-wrap justify-center gap-2 sm:mb-2.5 sm:justify-start sm:pl-[254px]"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.key;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    const next = active ? 'all' : tab.key;
                    setCategory(next);
                    const nextQ = query.trim() || tab.sample;
                    if (!query.trim()) setQuery(nextQ);
                    void runSearch(nextQ, next);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-[0.76rem] font-medium tracking-[0.01em] transition-all sm:px-3.5 ${
                    active
                      ? 'border-[#C98E2C] bg-gradient-to-b from-[#FFFBF0] via-[#FCECC8] to-[#F0D395] text-[#1D1814] shadow-[0_0_16px_rgba(233,194,116,0.55),0_1px_0_rgba(255,255,255,0.85)_inset]'
                      : 'border-[#D7B470] bg-gradient-to-b from-[#FFFDF7] via-[#FBF1DA] to-[#EDD6A8] text-[#2F2418] shadow-[0_4px_12px_rgba(0,0,0,0.4),0_1px_0_rgba(255,255,255,0.85)_inset] hover:brightness-103'
                  }`}
                >
                  <Icon />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Layered Metallic Gold Assembly */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query, category);
            }}
            className="relative flex flex-col items-stretch sm:h-[112px] sm:flex-row sm:items-center"
          >
            {/* LEFT ORNATE EMBLEM PLATE (taller, protrudes above & below main bar, notched left edge) */}
            <div className="relative z-30 mx-auto mb-3 w-[214px] shrink-0 sm:mx-0 sm:mb-0 sm:h-[168px] sm:w-[218px]">
              {/* Left chamfered outer metallic gold plate */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[18px] p-[2.5px] shadow-[0_10px_30px_rgba(0,0,0,0.55),0_0_24px_rgba(233,194,116,0.28)]"
                style={{
                  background:
                    'linear-gradient(155deg, #FCE7B0 0%, #D9A74A 38%, #A97626 68%, #F3D185 100%)',
                }}
              >
                <div
                  className="h-full w-full rounded-[15.5px]"
                  style={{
                    background:
                      'radial-gradient(ellipse 90% 80% at 50% 25%, #FFFDF6 0%, #FDF6E6 56%, #F6E8C8 100%)',
                    boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 6px rgba(185,134,48,0.18)',
                  }}
                />
              </div>

              {/* Ornate vertical side bevel grip on far-left edge */}
              <div
                aria-hidden="true"
                className="absolute left-[-5px] top-1/2 hidden h-[76px] w-[10px] -translate-y-1/2 rounded-l-[6px] border border-r-0 border-[#C9963A] sm:block"
                style={{
                  background: 'linear-gradient(180deg, #F6DDA0 0%, #DFB25E 50%, #C48F35 100%)',
                  clipPath: 'polygon(0 14%, 100% 0, 100% 100%, 0 86%)',
                }}
              />

              {/* Subtle golden stardust sparkles above mandala halo */}
              <div aria-hidden="true" className="pointer-events-none absolute -top-16 left-1/2 hidden -translate-x-1/2 sm:block">
                <span className="absolute -left-14 top-6 size-1 rounded-full bg-[#FFE9AA] shadow-[0_0_8px_#FFD670]" />
                <span className="absolute -right-12 top-3 size-1.5 rounded-full bg-[#FFF2C4] shadow-[0_0_10px_#FFD670]" />
                <span className="absolute left-8 top-0 size-1 rounded-full bg-[#FFD878] shadow-[0_0_6px_#E9C274]" />
                <span className="absolute -left-7 top-1 size-0.5 rounded-full bg-[#FFF8E0] shadow-[0_0_6px_#FFD670]" />
              </div>

              {/* Golden Ashoka Stambh + Lotus + Scalloped Mandala Crest (floating across top edge!) */}
              <div className="relative flex h-full flex-col items-center justify-end pb-4 pt-2 sm:pt-0">
                <img
                  src="/media/ai-crest.png"
                  alt="Golden Ashoka Stambh resting on lotus blossom inside mandala halo"
                  className="pointer-events-none relative -mt-8 h-[116px] w-[102px] select-none object-contain drop-shadow-[0_4px_18px_rgba(233,182,78,0.42)] sm:absolute sm:-top-[54px] sm:left-1/2 sm:mt-0 sm:h-[164px] sm:w-[144px] sm:-translate-x-1/2"
                />

                {/* Bold AI ASSISTANCE wordmark */}
                <div className="relative z-10 mt-1 text-center sm:mt-auto sm:pb-2.5">
                  <div
                    className="font-sans text-[1.06rem] font-extrabold leading-none tracking-[0.04em] uppercase sm:text-[1.16rem]"
                    style={{
                      color: '#C25F18',
                      textShadow: '0 1px 0 rgba(255,255,255,0.9)',
                    }}
                  >
                    AI ASSISTANCE
                  </div>
                </div>
              </div>

              {/* Sage-Green Status Pill straddling bottom border */}
              <div className="absolute -bottom-3 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap">
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-[#6E9E6E] px-3 py-0.5 font-sans text-[0.54rem] font-bold tracking-[0.06em] text-[#1A351E] uppercase shadow-[0_2px_8px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.65)]"
                  style={{
                    background: 'linear-gradient(180deg, #E1F2D8 0%, #A9D39E 65%, #84BC7D 100%)',
                  }}
                >
                  <span aria-hidden="true" className="size-1 rounded-full bg-[#1B6B3A]" />
                  Indian Politics AI · Online
                </span>
              </div>
            </div>

            {/* RIGHT CHAMFERED METALLIC BRUSHED-GOLD BAR */}
            <div className="relative z-20 flex-1 sm:-ml-4 sm:h-[106px]">
              {/* Top-Right & Bottom-Right Decorative Gold Wing Shoulders with Diagonal Vent Etches */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-[10px] right-[26px] hidden h-[14px] w-[142px] items-center justify-end gap-1.5 border border-b-0 border-[#F6DD9A] pr-7 sm:flex"
                style={{
                  background: 'linear-gradient(180deg, #F8E2A6 0%, #D9A74A 75%, #B5812B 100%)',
                  clipPath: 'polygon(12% 0, 88% 0, 100% 100%, 0 100%)',
                  boxShadow: '0 -2px 14px rgba(233,194,116,0.38)',
                }}
              >
                <span className="h-[6px] w-[1.5px] rotate-[28deg] bg-[#7D5313]/55" />
                <span className="h-[6px] w-[1.5px] rotate-[28deg] bg-[#7D5313]/55" />
                <span className="h-[6px] w-[1.5px] rotate-[28deg] bg-[#7D5313]/55" />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[10px] right-[26px] hidden h-[14px] w-[142px] items-center justify-end gap-1.5 border border-t-0 border-[#D9A74A] pr-7 sm:flex"
                style={{
                  background: 'linear-gradient(180deg, #C79238 0%, #E7C373 60%, #A97524 100%)',
                  clipPath: 'polygon(0 0, 100% 0, 88% 100%, 12% 100%)',
                  boxShadow: '0 4px 16px rgba(233,194,116,0.34)',
                }}
              >
                <span className="h-[6px] w-[1.5px] -rotate-[28deg] bg-[#7D5313]/55" />
                <span className="h-[6px] w-[1.5px] -rotate-[28deg] bg-[#7D5313]/55" />
                <span className="h-[6px] w-[1.5px] -rotate-[28deg] bg-[#7D5313]/55" />
              </div>

              {/* Left top/bottom small metallic gold trim shoulders */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[6px] left-[28px] hidden h-[8px] w-[112px] border border-t-0 border-[#D4A24C] sm:block"
                style={{
                  background: 'linear-gradient(180deg, #D9A74A 0%, #F3D487 55%, #B5812B 100%)',
                  clipPath: 'polygon(0 0, 100% 0, 90% 100%, 10% 100%)',
                }}
              />

              {/* Outer Brushed-Gold Capsule Frame */}
              <div
                className="relative flex h-full w-full items-center rounded-[18px] p-[4px] shadow-[0_12px_40px_rgba(0,0,0,0.58),0_0_32px_rgba(233,194,116,0.28)] sm:rounded-l-none sm:rounded-r-[22px] sm:py-[6px] sm:pl-[20px] sm:pr-[8px]"
                style={{
                  background:
                    'linear-gradient(180deg, #FBE6AE 0%, #DCAB4F 22%, #C48F35 50%, #E7C271 78%, #A67322 100%)',
                }}
              >
                {/* Inner Ivory Capsule with Exact Tricolour Split Accent Stripes */}
                <div
                  className="relative flex h-full w-full items-center gap-2 overflow-hidden rounded-[14px] px-4 py-3 sm:gap-3 sm:rounded-[16px] sm:py-0 sm:pl-6 sm:pr-2.5"
                  style={{
                    background:
                      'linear-gradient(180deg, #FFFDF7 0%, #FBF5E6 52%, #F6EAD0 100%)',
                    boxShadow: 'inset 0 2px 6px rgba(173,124,42,0.16), inset 0 -1px 2px rgba(255,255,255,0.9)',
                  }}
                >
                  {/* Exact Top & Bottom Tricolour Split Stripes (Saffron left, White/Cream middle, Green right) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[4px]"
                    style={{
                      background:
                        'linear-gradient(90deg, #E8741E 0%, #F58F32 28%, transparent 29%, transparent 59%, #197A3E 60%, #24964E 100%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[4px]"
                    style={{
                      background:
                        'linear-gradient(90deg, #E8741E 0%, #F58F32 28%, transparent 29%, transparent 59%, #197A3E 60%, #24964E 100%)',
                    }}
                  />

                  {/* Subtle diagonal sunlight sheen */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(112deg, transparent 22%, rgba(255,255,255,0.45) 40%, transparent 58%)',
                    }}
                  />

                  {/* Centered Faint Sepia-Gold Watermark 24-Spoke Ashoka Chakra */}
                  <AshokaChakra
                    aria-hidden="true"
                    strokeWidth={1.15}
                    className="pointer-events-none absolute left-[46%] top-1/2 size-[88px] -translate-x-1/2 -translate-y-1/2 text-[#C9A063]/[0.24] sm:size-[104px]"
                  />

                  {/* Search Input */}
                  <label htmlFor="loklekha-ai-input" className="sr-only">
                    Ask AI Assistance about Indian Politics, Policies, MPs, and Elections
                  </label>
                  <input
                    ref={inputRef}
                    id="loklekha-ai-input"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask AI Assistance about Indian Politics, Policies, MPs, & Elections..."
                    className="relative z-10 w-full bg-transparent text-[0.95rem] font-medium text-[#3D2E1D] placeholder:text-[#785E3B]/90 focus:outline-none sm:text-[1.08rem]"
                  />

                  {/* Voice Mic Icon */}
                  <button
                    type="button"
                    onClick={handleVoice}
                    aria-label="Ask with voice"
                    title="Voice search (en-IN)"
                    className={`relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors ${
                      listening
                        ? 'bg-[#E07820]/20 text-[#C25F18]'
                        : 'text-[#C86E22] hover:bg-[#E9C274]/25'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden="true">
                      <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 1 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11Z" />
                    </svg>
                  </button>

                  {/* Golden Double 4-Point Sparkle */}
                  <span aria-hidden="true" className="relative z-10 hidden shrink-0 text-[#D99B38] sm:inline">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="size-5.5">
                      <path d="M10.5 3l1.6 5.4L17.5 10l-5.4 1.6L10.5 17l-1.6-5.4L3.5 10l5.4-1.6L10.5 3ZM18.5 14l.8 2.4L21.7 17.2l-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8.8-2.4Z" />
                    </svg>
                  </span>

                  {/* Recessed Gold-Framed Glossy 3D Saffron-Orange SEARCH Button */}
                  <div
                    className="relative z-10 shrink-0 rounded-[12px] p-[3px]"
                    style={{
                      background:
                        'linear-gradient(180deg, #FCE3A1 0%, #D9A441 55%, #A67322 100%)',
                      boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.6), 0 3px 10px rgba(0,0,0,0.2)',
                    }}
                  >
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex h-[44px] items-center gap-2 rounded-[9px] border border-[#FFF1C9]/70 px-4 font-sans text-[0.82rem] font-extrabold tracking-[0.06em] text-white uppercase transition-transform hover:brightness-106 active:scale-[0.98] disabled:opacity-65 sm:h-[52px] sm:px-6 sm:text-[0.92rem]"
                      style={{
                        background:
                          'linear-gradient(180deg, #FFA947 0%, #F47E20 48%, #DE5B0E 100%)',
                        boxShadow:
                          'inset 0 2px 3px rgba(255,246,214,0.68), inset 0 -2px 4px rgba(154,52,4,0.45), 0 2px 8px rgba(222,91,14,0.42)',
                        textShadow: '0 1px 2px rgba(122,42,0,0.45)',
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="size-4.5" aria-hidden="true">
                        <circle cx="10.8" cy="10.8" r="6.8" />
                        <path d="m20 20-3.8-3.8" />
                      </svg>
                      <span>{loading ? 'Searching' : 'Search'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Suggested Queries */}
        <div className="mt-8 flex flex-wrap items-center gap-2 sm:mt-14">
          <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-[#E9C274]/80">
            Try asking:
          </span>
          {QUICK_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuery(sample);
                setCategory('all');
                void runSearch(sample, 'all');
              }}
              className="rounded-full border border-[#E9C274]/30 bg-[#1B140E]/85 px-2.5 py-1 font-mono text-[0.6rem] text-[#F6F0E4]/90 transition-colors hover:border-[#E9C274] hover:text-[#E9C274]"
            >
              {sample}
            </button>
          ))}
        </div>

        {voiceNotice && (
          <p className="mt-2 font-mono text-[0.64rem] text-[#F2D38E]">{voiceNotice}</p>
        )}

        {!loading && !error && !result && (
          <p className="mt-10 text-center font-mono text-[0.58rem] uppercase tracking-[0.2em] text-[#E9C274]/55">
            Move mouse · trackpad · Arrow / WASD keys to rotate &amp; reflect the 3D Lotus
          </p>
        )}

        {/* Loading / Error / Grounded Results Panel */}
        {(loading || error || result) && (
          <div
            data-results-scroll
            className="mt-4 max-h-[56vh] overflow-y-auto rounded-lg border border-[#D4A24C]/65 bg-[#FBF8F3] p-5 text-[#1D1814] shadow-[0_20px_60px_rgba(0,0,0,0.5)] sm:p-7"
          >
            {loading && (
              <div className="flex items-center gap-3 py-6 font-mono text-[0.74rem] uppercase tracking-[0.12em] text-[#594E43]">
                <AshokaChakra className="size-5 animate-spin text-[#1A365D]" strokeWidth={1.5} />
                <span>Searching live SQLite parliamentary archive…</span>
              </div>
            )}

            {!loading && error && (
              <div className="rounded-sm border border-[#8B2635]/35 bg-[#8B2635]/8 p-4 text-[0.88rem] text-[#7A1E2C]">
                <strong>Search failed:</strong> {error}
              </div>
            )}

            {!loading && !error && result && result.status === 'not_found' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-sm border px-2.5 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${confidenceTone('NOT FOUND')}`}>
                    NOT FOUND
                  </span>
                  <span className="font-mono text-[0.58rem] uppercase tracking-[0.1em] text-[#6F6254]">
                    0 verified sources
                  </span>
                </div>
                <h3 className="font-serif text-[1.55rem] font-medium leading-[1.2] text-[#1D1814]">
                  Answer not found in verified sources.
                </h3>
                {import.meta.env.DEV && result.debugReason && (
                  <p className="font-mono text-[0.62rem] text-[#7A1E2C]/80">
                    [dev debug] {result.debugReason}
                  </p>
                )}
                {result.directAnswer && result.directAnswer !== 'Answer not found in verified sources.' && (
                  <p className="max-w-[68ch] text-[0.88rem] leading-[1.6] text-[#594E43]">
                    {result.directAnswer}
                  </p>
                )}
              </div>
            )}

            {!loading && !error && result && result.status === 'ok' && (
              <div className="space-y-6">
                {/* 1. Concise Direct Answer ONCE (no duplicate headline/body) */}
                <div className="border-b border-[#DDD2BF] pb-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-sm border px-2.5 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${confidenceTone(result.confidencePill)}`}
                    >
                      {result.source === 'google_search'
                        ? 'GOOGLE SEARCH · VERIFIED'
                        : result.source === 'ai_general'
                          ? 'AI ANSWER · GENERAL KNOWLEDGE'
                          : 'ARCHIVE-GROUNDED · LIVE SQLITE'}
                    </span>
                    <span className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2 py-0.5 font-mono text-[0.56rem] uppercase tracking-[0.08em] text-[#594E43]">
                      {result.intent.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-3 text-[1rem] leading-[1.68] text-[#1D1814]">
                    {renderTextWithLinks(result.answer)}
                  </p>
                  {result.note && (
                    <p className="mt-2 font-mono text-[0.64rem] text-[#8C450E]">
                      {result.note}
                    </p>
                  )}

                  {/* Clickable Source Links from sources[] */}
                  {result.sources && result.sources.length > 0 && (
                    <div className="mt-4">
                      <p className="font-mono text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-[#6F6254]">
                        Sources ({result.sources.length})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {result.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-[360px] items-center gap-1.5 rounded-sm border border-[#1A365D]/28 bg-[#F3EDE2]/75 px-2.5 py-1 font-mono text-[0.62rem] text-[#1A365D] underline decoration-[#1A365D]/30 underline-offset-4 hover:decoration-[#1A365D]"
                          >
                            <span className="truncate">{src.title}</span>
                            <span aria-hidden="true" className="shrink-0">↗</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Evidence & Citations (Bills, Q&As, Debates, Committees, Briefings, Sessions) */}
                {result.bills.length > 0 && (
                  <section aria-label="Matched Bills" className="space-y-3">
                    <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                      Evidence · Bills &amp; Legislation ({result.bills.length})
                    </h3>
                    <div className="space-y-3">
                      {result.bills.map((b) => (
                        <article
                          key={b.id}
                          className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/55 p-4"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-sm border px-2 py-0.5 font-mono text-[0.58rem] font-medium uppercase ${statusTone(b.status)}`}>
                              {b.status}
                            </span>
                            <span className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2 py-0.5 font-mono text-[0.56rem] uppercase text-[#594E43]">
                              {b.house}
                            </span>
                            <span className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2 py-0.5 font-mono text-[0.56rem] uppercase text-[#6F6254]">
                              {b.dataOrigin === 'official' ? 'Official Record' : 'Secondary · PRS'}
                            </span>
                            <span className="font-mono text-[0.62rem] text-[#6F6254]">
                              Intro: {b.introductionDate}
                            </span>
                          </div>
                          <h4 className="mt-2 font-serif text-[1.28rem] font-semibold leading-[1.2] text-[#1D1814]">
                            {b.officialTitle}
                          </h4>
                          <p className="mt-1 font-mono text-[0.64rem] text-[#594E43]">
                            {b.ministry}
                          </p>
                          {b.plainSummary && (
                            <p className="mt-2 text-[0.86rem] leading-[1.6] text-[#3E352D]">
                              {b.plainSummary}
                            </p>
                          )}
                          {b.timeline.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {b.timeline.map((ev, idx) => (
                                <span
                                  key={`${b.id}-ev-${idx}`}
                                  className="rounded-sm border border-[#DDD2BF] bg-[#FBF8F3] px-2 py-0.5 font-mono text-[0.58rem] text-[#1D1814]"
                                >
                                  <strong>{ev.date}</strong> · {ev.stageLabel}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-[0.62rem] uppercase tracking-[0.08em]">
                            <Link
                              to={`/bills/${b.id}`}
                              onClick={onClose}
                              className="font-medium text-[#1A365D] underline underline-offset-4"
                            >
                              Open Full Bill Record →
                            </Link>
                            {b.fullTextUrl && (
                              <a
                                href={b.fullTextUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#22543D] underline underline-offset-4"
                              >
                                Official Bill PDF ↗
                              </a>
                            )}
                            {b.prsUrl && (
                              <a
                                href={b.prsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#8C450E] underline underline-offset-4"
                              >
                                PRS Brief ↗
                              </a>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* Matched Questions & Answers */}
                {result.questions.length > 0 && (
                  <section aria-label="Matched Questions" className="space-y-2.5">
                    <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                      Parliamentary Questions ({result.questions.length})
                    </h3>
                    <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
                      {result.questions.map((q) => (
                        <div key={q.id} className="p-3.5 text-[0.84rem]">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6rem] uppercase text-[#6F6254]">
                            <span className="font-semibold text-[#1A365D]">
                              {q.question_type} Q.{q.question_number}
                            </span>
                            <span>{q.date_iso}</span>
                            <span>{q.ministry}</span>
                          </div>
                          <p className="mt-1 font-medium text-[#1D1814]">{q.subject}</p>
                          <p className="mt-0.5 text-[0.78rem] text-[#594E43]">Asked by: {q.asked_by}</p>
                          <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[0.6rem] uppercase">
                            <a href={q.document_url} target="_blank" rel="noreferrer" className="text-[#1A365D] underline">
                              eLibrary Record ↗
                            </a>
                            {q.pdf_url && (
                              <a href={q.pdf_url} target="_blank" rel="noreferrer" className="text-[#22543D] underline">
                                Official Reply PDF ↗
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Matched Debates & Bulletins */}
                {result.debates.length > 0 && (
                  <section aria-label="Matched Debates" className="space-y-2.5">
                    <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                      Debates &amp; Bulletins ({result.debates.length})
                    </h3>
                    <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
                      {result.debates.map((d) => (
                        <div key={d.id} className="p-3.5 text-[0.84rem]">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6rem] uppercase text-[#6F6254]">
                            <span>{d.date_iso}</span>
                            <span>{d.classification}</span>
                            {Boolean(d.is_uncorrected) && (
                              <span className="rounded-sm border border-[#8F641B]/35 px-1 text-[#6D4B13]">
                                Uncorrected
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-medium text-[#1D1814]">{d.title}</p>
                          <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[0.6rem] uppercase">
                            <a href={d.document_url} target="_blank" rel="noreferrer" className="text-[#1A365D] underline">
                              eLibrary Record ↗
                            </a>
                            {d.pdf_url && (
                              <a href={d.pdf_url} target="_blank" rel="noreferrer" className="text-[#22543D] underline">
                                Official PDF ↗
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Matched Committee Reports */}
                {result.committees.length > 0 && (
                  <section aria-label="Matched Committee Reports" className="space-y-2.5">
                    <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                      Committee Reports ({result.committees.length})
                    </h3>
                    <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
                      {result.committees.map((c) => (
                        <div key={c.id} className="p-3.5 text-[0.84rem]">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6rem] uppercase text-[#6F6254]">
                            <span>{c.date_iso}</span>
                            <span>{c.committee_name}</span>
                            {c.report_number && <span>Report #{c.report_number}</span>}
                          </div>
                          <p className="mt-1 text-[#1D1814]">{c.title}</p>
                          {c.pdf_url && (
                            <a href={c.pdf_url} target="_blank" rel="noreferrer" className="mt-1.5 inline-block font-mono text-[0.6rem] uppercase text-[#22543D] underline">
                              Official Report PDF ↗
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Matched Daily Briefings & Sessions */}
                {(result.briefings.length > 0 || result.sessions.length > 0) && (
                  <section className="grid gap-4 md:grid-cols-2">
                    {result.briefings.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                          Daily Briefings ({result.briefings.length})
                        </h3>
                        <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
                          {result.briefings.map((br) => (
                            <div key={br.date_iso} className="p-3 text-[0.82rem]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[0.7rem] font-semibold text-[#1A365D]">
                                  {br.date_iso}
                                </span>
                                {onOpenBriefingDate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onOpenBriefingDate(br.date_iso);
                                      onClose();
                                    }}
                                    className="font-mono text-[0.58rem] uppercase text-[#B85D16] underline"
                                  >
                                    Open Briefing →
                                  </button>
                                )}
                              </div>
                              <p className="mt-1 text-[#594E43]">{br.summary}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.sessions.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-[#1A365D]">
                          Parliamentary Sessions ({result.sessions.length})
                        </h3>
                        <div className="divide-y divide-[#EAE1D2] rounded-sm border border-[#DDD2BF] bg-[#FBF8F3]">
                          {result.sessions.map((s) => (
                            <div key={s.id} className="p-3 text-[0.82rem]">
                              <div className="font-medium text-[#1D1814]">{s.session_label}</div>
                              <div className="mt-0.5 font-mono text-[0.62rem] text-[#594E43]">
                                {s.period_text} · {s.sitting_count} sitting days
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}
                {/* 3. Related Chronological Milestones (collapsed below answer) */}
                {result.timeline.length > 0 && (
                  <details className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/45 px-4 py-3">
                    <summary className="cursor-pointer font-mono text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-[#B85D16] select-none">
                      Related chronological milestones ({result.timeline.length})
                    </summary>
                    <ol className="mt-3 space-y-1.5 border-l-2 border-[#D4A24C]/60 pl-4">
                      {result.timeline.map((ev, i) => (
                        <li key={`${ev.date}-${i}`} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-[0.82rem]">
                          <span className="font-mono text-[0.72rem] font-semibold tabular-nums text-[#1A365D]">
                            {ev.date}
                          </span>
                          <span className="text-[#1D1814]">{ev.label}</span>
                          <span className="font-mono text-[0.56rem] uppercase text-[#6F6254]">
                            [{ev.house} · {ev.origin}]
                          </span>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

                {/* 4. Dynamic Intent-Specific Follow-up Chips */}
                {result.followUps.length > 0 && (
                  <section aria-label="Follow-up questions" className="border-t border-[#EAE1D2] pt-4">
                    <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-[#6F6254]">
                      Suggested follow-ups
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.followUps.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setQuery(f);
                            setCategory('all');
                            void runSearch(f, 'all');
                          }}
                          className="rounded-full border border-[#D4A24C]/55 bg-[#F3EDE2] px-3 py-1 font-mono text-[0.62rem] text-[#1D1814] hover:border-[#1A365D]/50 hover:text-[#1A365D]"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
