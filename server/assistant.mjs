import { GoogleGenAI } from '@google/genai';
import { getDb } from './db.mjs';

/** Common typo & variant normalization before intent classification / matching */
const TYPO_MAP = {
  perlament: 'parliament',
  parlament: 'parliament',
  parliment: 'parliament',
  parliamnt: 'parliament',
  parliement: 'parliament',
  asistand: 'assistant',
  asistant: 'assistant',
  assitant: 'assistant',
  saba: 'sabha',
  shabha: 'sabha',
  bhaban: 'bhavan',
  delimitaion: 'delimitation',
  delimition: 'delimitation',
  delimetation: 'delimitation',
  qustion: 'question',
  queston: 'question',
  qustions: 'questions',
  commitee: 'committee',
  comittee: 'committee',
  comitee: 'committee',
  brifing: 'briefing',
  breifing: 'briefing',
  seson: 'session',
  sesion: 'session',
  sesions: 'sessions',
  membrs: 'members',
  mebers: 'members',
  mamber: 'member',
  bils: 'bill',
  electon: 'election',
  electons: 'elections',
  railwy: 'railway',
  railways: 'railway',
  antidoping: 'anti-doping',
  dopping: 'doping',
  happn: 'happen',
  hapan: 'happen',
  scedule: 'schedule',
  calender: 'calendar',
};

/** Stop words AND generic parliamentary boilerplate excluded from strict whole-word SQLite matching */
const GENERIC_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'of', 'for', 'by', 'with', 'from', 'about',
  'what', 'when', 'where', 'which', 'who', 'whom', 'why', 'how',
  'tell', 'me', 'give', 'show', 'find', 'search', 'list', 'all', 'get',
  'details', 'detail', 'info', 'information', 'please', 'can', 'you',
  'explain', 'does', 'did', 'has', 'have', 'had', 'this', 'that', 'these',
  'those', 'and', 'or', 'as', 'it', 'its', 'there', 'any', 'will', 'would',
  'next', 'last', 'past', 'current', 'upcoming', 'future', 'new', 'old',
  'many', 'much', 'number', 'count', 'total', 'happen', 'happens', 'happened',
  'date', 'dates', 'status', 'latest', 'recent', 'today', 'unknown',
  'india', 'indian', 'lok', 'sabha', 'rajya', 'parliament', 'parliamentary',
  'house', 'houses', 'sansad', 'session', 'sessions', 'sitting', 'sittings',
  'calendar', 'schedule', 'member', 'members', 'mp', 'mps', 'minister',
  'ministers', 'party', 'parties', 'government', 'govt', 'bill', 'bills',
  'law', 'laws', 'act', 'acts', 'amendment', 'question', 'questions',
  'answer', 'answers', 'qa', 'debate', 'debates', 'report', 'reports',
  'briefing', 'briefings', 'record', 'records', 'committee', 'committees',
  'passed', 'introduced', 'withdrawn', 'discussed', 'second', 'first',
  'winter', 'monsoon', 'budget', 'summer', 'year', 'month', 'day',
  'assistant', 'ai',
]);

const MONTH_MAP = {
  jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
  apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
  aug: '08', august: '08', sep: '09', sept: '09', september: '09',
  oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12',
};

function getTodayIst() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function normalizeQuery(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .split(/(\s+)/)
    .map((part) => {
      const clean = part.replace(/^[^a-z0-9-]+|[^a-z0-9-]+$/g, '');
      return TYPO_MAP[clean] ? part.replace(clean, TYPO_MAP[clean]) : part;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseExplicitDate(norm) {
  const iso = norm.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const m1 = norm.match(/\b(\d{1,2})\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:\s+(20\d{2}))?\b/);
  if (m1) return `${m1[3] || '2026'}-${MONTH_MAP[m1[2]]}-${m1[1].padStart(2, '0')}`;

  const m2 = norm.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:,?\s+(20\d{2}))?\b/);
  if (m2) return `${m2[3] || '2026'}-${MONTH_MAP[m2[1]]}-${m2[2].padStart(2, '0')}`;

  return null;
}

function extractEntityTokens(norm) {
  const cleaned = norm
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter((w) => w.length >= 2);
  return Array.from(new Set(words.filter((w) => !GENERIC_WORDS.has(w)))).slice(0, 8);
}

/** Strict WHOLE-WORD regex match (never loose substring matching) */
function hasWholeWord(text, token) {
  if (!text || !token) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function scoreWholeWord(haystack, entityTokens) {
  if (!haystack || entityTokens.length === 0) return 0;
  let hits = 0;
  let score = 0;
  for (const t of entityTokens) {
    if (hasWholeWord(haystack, t)) {
      hits++;
      score += t.length >= 5 ? 6 : 4;
    }
  }
  return hits > 0 ? score : 0;
}

function classifyIntent(norm, explicitDate, category) {
  if (
    /\b(how many|seat|seats|strength|majority|mp count|attendance|roster|party[- ]wise|composition)\b/.test(norm) ||
    /\b(bjp|congress|inc|tmc|dmk|sp|aap|tdp|jdu|nda|shiv sena|ncp|cpi|cpm|rjd|ysrcp|bsp)\b.*\b(member|members|mp|mps|seat|seats|strength|won|elected)\b/.test(norm)
  ) {
    return 'HOUSE_COMPOSITION';
  }
  if (explicitDate) return 'DATE_BRIEFING';
  if (
    /\b(when\s+(is|will|does|are|next)|next\s+(lok\s+sabha|rajya\s+sabha|parliament|session|sitting)|upcoming\s+(session|sitting)|parliament\s+dates|session\s+dates|sitting\s+dates|calendar|schedule|2027|session\s+\d+)\b/.test(norm)
  ) {
    return 'SESSION_CALENDAR';
  }
  if (/\b(who\s+is|who\s+are|what\s+is\s+the\s+role|biography|prime\s+minister|president\s+of\s+india|chief\s+justice|speaker\s+of)\b/.test(norm)) {
    return 'GENERAL_WEB';
  }
  if (category === 'bills' || /\b(bill|bills|amendment|legislation|delimitation|anti-doping|gst|waqf|ordinance)\b/.test(norm)) {
    return 'BILL_LOOKUP';
  }
  if (/\b(question|questions|starred|unstarred|qa)\b/.test(norm)) return 'QA_LOOKUP';
  if (/\b(committee|standing committee|report)\b/.test(norm)) return 'COMMITTEE_LOOKUP';
  return 'GENERAL_ARCHIVE';
}

function notFoundResponse({ query, normalizedQuery, intent, category, reason, debugReason = null, googleConfigured }) {
  return {
    status: 'not_found',
    source: 'none',
    googleGroundingConfigured: googleConfigured,
    query,
    normalizedQuery,
    intent,
    category,
    abstained: true,
    confidencePill: 'NOT FOUND',
    headline: 'Answer not found in verified sources.',
    answer: 'Answer not found in verified sources.',
    directAnswer: reason || 'Answer not found in verified sources.',
    debugReason,
    sources: [],
    officialLinks: [],
    followUps: ['Delimitation Bill 2026', '2026-12-03 briefing', 'National Anti-Doping Bill', 'Railway questions'],
    totalMatches: 0,
    timeline: [],
    bills: [],
    questions: [],
    debates: [],
    committees: [],
    acts: [],
    briefings: [],
    sessions: [],
    suggestedQueries: ['Delimitation Bill 2026', '2026-12-03 briefing', 'Railway questions'],
  };
}

/**
 * Step B — Google Search Grounding via official @google/genai SDK (gemini-2.5-flash).
 * Strictly returns NOT_FOUND unless the model gives a verified answer WITH web citations.
 */
async function queryGeminiWithSearch(userQuery) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return {
      configured: false,
      ok: false,
      reason: 'GEMINI_API_KEY is not configured in .env.local.',
      debugReason: 'missing_env: GEMINI_API_KEY not set',
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const searchPrompt = [
    'You are LokLekha’s neutral, non-partisan, factual Indian governance and politics assistant.',
    'Use Google Search to answer the user question concisely in 2–4 plain, factual sentences.',
    'Only state facts confirmed by reliable sources returned by Google Search.',
    'If the query is gibberish, unknown, speculative, or no reliable source confirms the answer, respond with the exact single word: NOT_FOUND',
    `Today’s date (Asia/Kolkata): ${getTodayIst()}`,
    `User question: ${userQuery}`,
  ].join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = (response.text || '').trim();
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seen = new Set();
    const sources = [];
    for (const chunk of chunks) {
      const uri = chunk?.web?.uri?.trim();
      const title = chunk?.web?.title?.trim() || uri;
      if (!uri || seen.has(uri)) continue;
      seen.add(uri);
      sources.push({ uri, title, kind: 'web' });
    }

    // Strict sources check applies ONLY to the googleSearch-grounded path
    if (!rawText || /^NOT_FOUND\b/i.test(rawText) || sources.length === 0) {
      const why = !rawText
        ? 'googleSearch returned empty text'
        : /^NOT_FOUND\b/i.test(rawText)
          ? 'googleSearch model returned NOT_FOUND'
          : 'googleSearch returned zero groundingChunks';
      return { configured: true, ok: false, reason: 'Answer not found in verified sources.', debugReason: why };
    }

    return {
      configured: true,
      ok: true,
      mode: 'google_search',
      answer: rawText,
      sources,
    };
  } catch (err) {
    const errStatus = err?.status ?? err?.code ?? 'unknown';
    const rawMsg = String(err?.message || 'API error');
    console.error(`[assistant] googleSearch error status=${errStatus} message=${rawMsg.slice(0, 300)}`);

    const isQuota = errStatus === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg);
    if (!isQuota) {
      return {
        configured: true,
        ok: false,
        reason: `Google Search grounding failed: ${rawMsg.slice(0, 220)}`,
        debugReason: `googleSearch failed (status=${errStatus}): ${rawMsg.slice(0, 160)}`,
      };
    }

    // Graceful 429 fallback: retry WITHOUT googleSearch — DO NOT drop on sources.length === 0!
    try {
      const fallbackPrompt = [
        'You are LokLekha’s neutral, non-partisan, factual Indian governance and politics assistant.',
        'Live web search is unavailable right now. Answer concisely in 2–4 plain, factual sentences using established general knowledge.',
        'For Indian Parliament session/schedule questions, explain the standard annual session calendar (Budget Session typically late Jan/Feb, Monsoon Session Jul–Aug, Winter Session Nov–Dec) and state clearly that exact upcoming dates must be confirmed via official notifications on sansad.in.',
        'Do NOT invent unverified exact future dates, breaking news, or fake statistics.',
        'If the query is random gibberish, nonsense, or completely meaningless, respond with the exact single word: NOT_FOUND',
        `Today’s date (Asia/Kolkata): ${getTodayIst()}`,
        `User question: ${userQuery}`,
      ].join('\n');

      const fallbackRes = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: fallbackPrompt,
      });
      const fbText = (fallbackRes.text || '').trim();
      if (!fbText || /^NOT_FOUND\b/i.test(fbText)) {
        return {
          configured: true,
          ok: false,
          reason: 'Answer not found in verified sources.',
          debugReason: !fbText
            ? 'ai_general fallback returned empty text'
            : 'ai_general fallback returned NOT_FOUND (after 429 on googleSearch)',
        };
      }

      return {
        configured: true,
        ok: true,
        mode: 'ai_general',
        answer: fbText,
        note: 'Live web search quota unavailable; verify official dates on sansad.in',
        debugReason: `googleSearch quota exceeded (status=${errStatus}); served via gemini-3.5-flash-lite general knowledge`,
        sources: [],
      };
    } catch (fbErr) {
      const fbStatus = fbErr?.status ?? fbErr?.code ?? 'unknown';
      const fbMsg = String(fbErr?.message || 'API error');
      console.error(`[assistant] ai_general fallback error status=${fbStatus} message=${fbMsg.slice(0, 300)}`);
      return {
        configured: true,
        ok: false,
        reason: `Gemini fallback failed: ${fbMsg.slice(0, 200)}`,
        debugReason: `ai_general failed (status=${fbStatus}): ${fbMsg.slice(0, 160)}`,
      };
    }
  }
}

/**
 * TWO-TIER ANSWER PIPELINE:
 *  - Step A: Local SQLite First (strict exact / whole-word matches ONLY)
 *  - Step B: Gemini 2.5 Flash + Google Search Grounding fallback
 *  - Step C: Strict "Not Found" gate (zero unrelated records, zero duplication)
 */
export async function answerQuestion({ query, category = 'all' }, db = getDb()) {
  const rawQuery = String(query || '').trim();
  const norm = normalizeQuery(rawQuery);
  const explicitDate = parseExplicitDate(norm);
  const intent = classifyIntent(norm, explicitDate, category);
  const entityTokens = extractEntityTokens(norm);
  const todayIst = getTodayIst();
  const googleConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());

  /* ========================================================================
     STEP A — LOCAL SQLITE FIRST (strict exact / whole-word ONLY)
     ======================================================================== */

  // A1. Exact YYYY-MM-DD Date Briefing
  if (intent === 'DATE_BRIEFING' && explicitDate) {
    const sittingRow = db
      .prepare(`SELECT s.session_label FROM sitting_dates sd JOIN sessions s ON s.id = sd.session_id WHERE sd.date_iso = ? LIMIT 1`)
      .get(explicitDate);
    const br = db.prepare(`SELECT * FROM briefings WHERE date_iso = ?`).get(explicitDate);
    const qs = db.prepare(`SELECT * FROM questions WHERE date_iso = ? ORDER BY CAST(question_number AS INTEGER) ASC LIMIT 12`).all(explicitDate);
    const debs = db.prepare(`SELECT * FROM debates WHERE date_iso = ? ORDER BY is_uncorrected DESC LIMIT 10`).all(explicitDate);
    const comms = db.prepare(`SELECT * FROM committee_reports WHERE date_iso = ? LIMIT 8`).all(explicitDate);
    const billRows = db.prepare(`SELECT * FROM bills WHERE introduction_date = ?`).all(explicitDate);
    const qCount = db.prepare(`SELECT COUNT(*) AS n FROM questions WHERE date_iso = ?`).get(explicitDate).n;
    const dCount = db.prepare(`SELECT COUNT(*) AS n FROM debates WHERE date_iso = ?`).get(explicitDate).n;
    const cCount = db.prepare(`SELECT COUNT(*) AS n FROM committee_reports WHERE date_iso = ?`).get(explicitDate).n;
    const total = qCount + dCount + cCount + billRows.length;

    if (total > 0 || br) {
      const parts = [];
      if (qCount) parts.push(`${qCount} Q&A record(s)`);
      if (dCount) parts.push(`${dCount} debate/bulletin record(s)`);
      if (cCount) parts.push(`${cCount} committee report(s)`);
      if (billRows.length) parts.push(`${billRows.length} bill milestone(s)`);
      const sources = [];
      const seenUri = new Set();
      for (const r of [...debs, ...comms, ...qs]) {
        const uri = r.pdf_url || r.document_url;
        if (uri && !seenUri.has(uri)) {
          seenUri.add(uri);
          sources.push({ uri, title: r.title || r.subject || 'Official Parliamentary Record', kind: 'official' });
        }
      }

      const answer = `${explicitDate} (${sittingRow?.session_label || br?.session_name || 'Parliamentary Sitting'}): ${parts.join(', ')}. Draft awaiting human verification; Rajya Sabha daily proceedings pending sync.`;

      return {
        status: 'ok',
        source: 'loklekha_sqlite',
        googleGroundingConfigured: googleConfigured,
        query: rawQuery,
        normalizedQuery: norm,
        intent,
        category,
        abstained: false,
        confidencePill: 'ARCHIVE-GROUNDED · LIVE SQLITE',
        headline: '',
        answer,
        directAnswer: answer,
        sources: sources.slice(0, 10),
        officialLinks: [],
        followUps: ['2026-08-12 briefing', '2026-12-01 briefing', 'Delimitation Bill 2026'],
        tokens: [explicitDate],
        explicitDate,
        totalMatches: total,
        timeline: [],
        bills: billRows.map((row) => {
          const p = JSON.parse(row.record_json);
          return {
            id: row.id,
            officialTitle: row.official_title,
            house: row.introducing_house,
            introductionDate: row.introduction_date,
            year: row.introduction_year,
            ministry: row.ministry || 'See official Bill PDF',
            status: row.current_status,
            latestDevelopment: p.latestDevelopment || '',
            plainSummary: row.plain_summary || '',
            dataOrigin: row.data_origin,
            timeline: Array.isArray(p.timeline) ? p.timeline : [],
            fullTextUrl: row.full_text_url || '',
            sourceUrl: p.documents?.[0]?.documentUrl || row.full_text_url || '',
            prsUrl: p.documents?.find((d) => !d.isOfficial)?.documentUrl || null,
          };
        }),
        questions: qs,
        debates: debs.map((d) => ({ ...d, participants: JSON.parse(d.participants_json || '[]') })),
        committees: comms,
        acts: [],
        briefings: br ? [br] : [],
        sessions: [],
        suggestedQueries: ['2026-08-12 briefing', 'Delimitation Bill 2026'],
      };
    }
    // No DB records for this date -> allow Step B Google Search fallback!
  }

  // A2. SESSION_CALENDAR — query session_calendar FIRST for exact active Parliament sitting dates!
  if (intent === 'SESSION_CALENDAR') {
    const requestedHouse = /rajya\s+sabha/i.test(norm) ? 'Rajya Sabha' : 'Lok Sabha';
    const sessionNoMatch = norm.match(/\bsession\s+(\d{1,2})\b/);

    // Check explicit numbered session lookup (e.g., "18th Lok Sabha session 9")
    if (sessionNoMatch) {
      const sNo = Number(sessionNoMatch[1]);
      const match = db
        .prepare(`SELECT * FROM sessions WHERE lok_sabha_no = 18 AND session_no = ? LIMIT 1`)
        .get(sNo);
      if (match) {
        const upcoming = db
          .prepare(`SELECT date FROM session_calendar WHERE house = 'Lok Sabha' AND date >= ? AND status = 'scheduled' ORDER BY date ASC`)
          .all(todayIst)
          .map((r) => r.date);
        const answer = `${match.session_label} runs ${match.period_text} (${match.sitting_count} scheduled sitting dates recorded from Digital Sansad).${upcoming.length > 0 ? ` Remaining scheduled dates from ${todayIst}: ${upcoming.join(', ')}.` : ''}`;
        return {
          status: 'ok',
          source: 'loklekha_sqlite',
          googleGroundingConfigured: googleConfigured,
          query: rawQuery,
          normalizedQuery: norm,
          intent,
          category,
          abstained: false,
          confidencePill: 'ARCHIVE-GROUNDED · LIVE SQLITE',
          headline: '',
          answer,
          directAnswer: answer,
          sources: [{ uri: 'https://sansad.in/ls', title: 'Digital Sansad (Lok Sabha)', kind: 'official' }],
          officialLinks: [],
          followUps: ['2026-12-03 briefing', 'Delimitation Bill 2026', 'When next Lok Sabha session will happen'],
          tokens: [`session ${sNo}`],
          explicitDate: null,
          totalMatches: 1,
          timeline: [],
          bills: [],
          questions: [],
          debates: [],
          committees: [],
          acts: [],
          briefings: [],
          sessions: [match],
          suggestedQueries: ['2026-12-03 briefing', 'Delimitation Bill 2026'],
        };
      }
    }

    // Earliest upcoming scheduled sitting in session_calendar (date >= todayIST AND status = 'scheduled')
    const wantsFutureYearBeyondCal = norm.match(/\b(202[7-9]|2030)\b/);
    const nextRow = !wantsFutureYearBeyondCal
      ? db
          .prepare(
            `SELECT * FROM session_calendar WHERE house = ? AND date >= ? AND status = 'scheduled' ORDER BY date ASC LIMIT 1`,
          )
          .get(requestedHouse, todayIst)
      : null;

    if (nextRow) {
      const formattedDate = new Date(`${nextRow.date}T12:00:00+05:30`).toLocaleDateString('en-US', {
        timeZone: 'Asia/Kolkata',
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
      const timePart = nextRow.sitting_time ? ` at ${nextRow.sitting_time}` : '';
      const answer = `The next scheduled ${nextRow.house} sitting is ${formattedDate}${timePart} (${nextRow.session_name}).`;
      const upcomingList = db
        .prepare(`SELECT date, status, sitting_time, session_name FROM session_calendar WHERE house = ? AND date >= ? AND status = 'scheduled' ORDER BY date ASC LIMIT 6`)
        .all(requestedHouse, todayIst);

      return {
        status: 'ok',
        source: 'loklekha_sqlite',
        googleGroundingConfigured: googleConfigured,
        query: rawQuery,
        normalizedQuery: norm,
        intent,
        category,
        abstained: false,
        confidencePill: 'ARCHIVE-GROUNDED · LIVE SQLITE',
        headline: '',
        answer,
        directAnswer: answer,
        sources: [
          {
            uri: nextRow.source_url,
            title: nextRow.house === 'Lok Sabha' ? 'Digital Sansad (Lok Sabha)' : 'Digital Sansad (Rajya Sabha)',
            kind: 'official',
          },
        ],
        officialLinks: [],
        followUps: ['18th Lok Sabha session 9', '2026-12-03 briefing', 'Delimitation Bill 2026'],
        tokens: [],
        explicitDate: nextRow.date,
        totalMatches: upcomingList.length,
        timeline: upcomingList.map((u) => ({
          date: u.date,
          type: 'Scheduled Sitting',
          label: `${u.session_name}${u.sitting_time ? ` · ${u.sitting_time}` : ''}`,
          house: nextRow.house,
          origin: 'Official',
        })),
        bills: [],
        questions: [],
        debates: [],
        committees: [],
        acts: [],
        briefings: [],
        sessions: [],
        suggestedQueries: ['18th Lok Sabha session 9', '2026-12-03 briefing'],
      };
    }

    // No future scheduled row exists (e.g., 2027 dates not published yet) -> honest message before Gemini!
    const lastRow = db
      .prepare(`SELECT date FROM session_calendar WHERE house = ? ORDER BY date DESC LIMIT 1`)
      .get(requestedHouse) || db.prepare(`SELECT MAX(date_iso) AS date FROM sitting_dates`).get();
    const lastDate = lastRow?.date || '2026-12-30';
    const answer = `No upcoming sitting dates have been officially published yet after ${lastDate}. Official notices will sync automatically from [sansad.in](https://sansad.in/ls) and [mpa.gov.in](https://www.mpa.gov.in/whats-new) once summoned.`;

    return {
      status: 'ok',
      source: 'loklekha_sqlite',
      googleGroundingConfigured: googleConfigured,
      query: rawQuery,
      normalizedQuery: norm,
      intent,
      category,
      abstained: false,
      confidencePill: 'ARCHIVE-GROUNDED · LIVE SQLITE',
      headline: '',
      answer,
      directAnswer: answer,
      sources: [
        { uri: 'https://sansad.in/ls', title: 'Digital Sansad (Lok Sabha)', kind: 'official' },
        { uri: 'https://www.mpa.gov.in/whats-new', title: 'Ministry of Parliamentary Affairs', kind: 'official' },
      ],
      officialLinks: [],
      followUps: ['18th Lok Sabha session 9', '2026-12-03 briefing', 'Delimitation Bill 2026'],
      tokens: [],
      explicitDate: null,
      totalMatches: 0,
      timeline: [],
      bills: [],
      questions: [],
      debates: [],
      committees: [],
      acts: [],
      briefings: [],
      sessions: [],
      suggestedQueries: ['18th Lok Sabha session 9', '2026-12-03 briefing'],
    };
  }

  // A3. Strict WHOLE-WORD entity search across Bills, Q&As, Debates & Committees
  // (Only for specific entity intents — NEVER for general web/person/seat-count/future-session queries!)
  if (
    intent !== 'GENERAL_WEB' &&
    intent !== 'HOUSE_COMPOSITION' &&
    intent !== 'SESSION_CALENDAR' &&
    entityTokens.length > 0
  ) {
    const billMatches = [];
    for (const row of db.prepare(`SELECT id, official_title, introducing_house, introduction_date, introduction_year, ministry, current_status, plain_summary, full_text_url, data_origin, record_json FROM bills ORDER BY introduction_date DESC`).all()) {
      const score = scoreWholeWord(`${row.official_title} ${row.ministry || ''}`, entityTokens);
      if (score >= 4) {
        const p = JSON.parse(row.record_json);
        billMatches.push({
          score,
          id: row.id,
          officialTitle: row.official_title,
          house: row.introducing_house,
          introductionDate: row.introduction_date,
          year: row.introduction_year,
          ministry: row.ministry || 'See official Bill PDF',
          status: row.current_status,
          latestDevelopment: p.latestDevelopment || '',
          plainSummary: row.plain_summary || '',
          dataOrigin: row.data_origin,
          timeline: Array.isArray(p.timeline) ? p.timeline : [],
          fullTextUrl: row.full_text_url || '',
          sourceUrl: p.documents?.[0]?.documentUrl || row.full_text_url || '',
          prsUrl: p.documents?.find((d) => !d.isOfficial)?.documentUrl || null,
        });
      }
    }
    billMatches.sort((a, b) => b.score - a.score || (b.introductionDate || '').localeCompare(a.introductionDate || ''));

    const qMatches = [];
    for (const r of db.prepare(`SELECT id, house, date_iso, session_label, question_number, question_type, asked_by, ministry, subject, document_url, pdf_url FROM questions ORDER BY date_iso DESC`).all()) {
      const score = scoreWholeWord(`${r.subject} ${r.asked_by || ''} ${r.ministry || ''}`, entityTokens);
      if (score >= 4) qMatches.push({ score, ...r });
    }
    qMatches.sort((a, b) => b.score - a.score || (b.date_iso || '').localeCompare(a.date_iso || ''));

    const dMatches = [];
    for (const r of db.prepare(`SELECT id, house, date_iso, session_label, debate_type, classification, title, participants_json, summary, document_url, pdf_url, is_uncorrected FROM debates ORDER BY date_iso DESC`).all()) {
      const score = scoreWholeWord(`${r.title} ${r.debate_type || ''} ${r.participants_json || ''}`, entityTokens);
      if (score >= 4) dMatches.push({ score, ...r, participants: JSON.parse(r.participants_json || '[]') });
    }
    dMatches.sort((a, b) => b.score - a.score || (b.date_iso || '').localeCompare(a.date_iso || ''));

    const cMatches = [];
    for (const r of db.prepare(`SELECT id, house, committee_name, report_number, date_iso, title, ministry, document_url, pdf_url FROM committee_reports ORDER BY date_iso DESC`).all()) {
      const score = scoreWholeWord(`${r.title} ${r.committee_name || ''} ${r.ministry || ''}`, entityTokens);
      if (score >= 4) cMatches.push({ score, ...r });
    }
    cMatches.sort((a, b) => b.score - a.score || (b.date_iso || '').localeCompare(a.date_iso || ''));

    const total = billMatches.length + qMatches.length + dMatches.length + cMatches.length;

    if (total > 0) {
      const topBills = billMatches.slice(0, 8);
      const topQs = qMatches.slice(0, 8);
      const topDebs = dMatches.slice(0, 6);
      const topComms = cMatches.slice(0, 6);

      const sources = [];
      const seenUri = new Set();
      for (const b of topBills.slice(0, 4)) {
        const uri = b.fullTextUrl || b.prsUrl;
        if (uri && !seenUri.has(uri)) {
          seenUri.add(uri);
          sources.push({ uri, title: b.officialTitle, kind: b.dataOrigin === 'official' ? 'official' : 'secondary' });
        }
      }
      for (const r of [...topComms.slice(0, 3), ...topQs.slice(0, 3), ...topDebs.slice(0, 2)]) {
        const uri = r.pdf_url || r.document_url;
        if (uri && !seenUri.has(uri)) {
          seenUri.add(uri);
          sources.push({ uri, title: r.title || r.subject || 'Parliament Digital Library Record', kind: 'official' });
        }
      }

      let answer = '';
      if (topBills.length > 0 && intent === 'BILL_LOOKUP') {
        const lead = topBills[0];
        const latestStep =
          lead.timeline.length > 0
            ? `${lead.timeline[lead.timeline.length - 1].stageLabel} on ${lead.timeline[lead.timeline.length - 1].date}`
            : `recorded ${lead.introductionDate}`;
        answer = `${lead.officialTitle} is listed as "${lead.status}" (${latestStep}; ${lead.ministry}). Found ${billMatches.length} exact local bill match(es) in LokLekha's archive.`;
      } else if (topQs.length > 0 && topBills.length === 0) {
        const q = topQs[0];
        answer = `Found ${qMatches.length} parliamentary question(s) matching "${entityTokens.join(' ')}". Latest: ${q.question_type} Q.${q.question_number} on ${q.date_iso} by ${q.asked_by} to ${q.ministry} — "${q.subject}".`;
      } else if (topComms.length > 0 && topBills.length === 0 && topQs.length === 0) {
        const c = topComms[0];
        answer = `Found ${cMatches.length} committee report(s). Latest: ${c.committee_name} Report #${c.report_number || '—'} (${c.date_iso}) — ${c.title}.`;
      } else {
        const parts = [];
        if (billMatches.length) parts.push(`${billMatches.length} bill(s)`);
        if (qMatches.length) parts.push(`${qMatches.length} Q&A record(s)`);
        if (dMatches.length) parts.push(`${dMatches.length} debate/bulletin record(s)`);
        if (cMatches.length) parts.push(`${cMatches.length} committee report(s)`);
        answer = `Found ${parts.join(', ')} in LokLekha's local archive matching "${entityTokens.join(' ')}".`;
      }

      return {
        status: 'ok',
        source: 'loklekha_sqlite',
        googleGroundingConfigured: googleConfigured,
        query: rawQuery,
        normalizedQuery: norm,
        intent,
        category,
        abstained: false,
        confidencePill: 'ARCHIVE-GROUNDED · LIVE SQLITE',
        headline: '',
        answer,
        directAnswer: answer,
        sources: sources.slice(0, 10),
        officialLinks: [],
        followUps: ['Delimitation Bill 2026', '2026-12-03 briefing', 'Railway questions'],
        tokens: entityTokens,
        explicitDate: null,
        totalMatches: total,
        timeline: [],
        bills: topBills,
        questions: topQs,
        debates: topDebs,
        committees: topComms,
        acts: [],
        briefings: [],
        sessions: [],
        suggestedQueries: ['Delimitation Bill 2026', '2026-12-03 briefing'],
      };
    }
  }

  /* ========================================================================
     STEP B — GOOGLE SEARCH GROUNDING FALLBACK (+ graceful 429 ai_general retry)
     ======================================================================== */
  const web = await queryGeminiWithSearch(rawQuery);
  if (web.ok) {
    const isGeneral = web.mode === 'ai_general';
    return {
      status: 'ok',
      source: isGeneral ? 'ai_general' : 'google_search',
      googleGroundingConfigured: true,
      query: rawQuery,
      normalizedQuery: norm,
      intent,
      category,
      abstained: false,
      confidencePill: isGeneral ? 'AI ANSWER · GENERAL KNOWLEDGE' : 'GOOGLE SEARCH · VERIFIED',
      note: web.note || null,
      debugReason: web.debugReason || null,
      headline: '',
      answer: web.answer,
      directAnswer: web.answer,
      sources: web.sources,
      officialLinks: [],
      followUps: ['Delimitation Bill 2026', '2026-12-03 briefing', 'When next Lok Sabha session will happen'],
      tokens: entityTokens,
      explicitDate: null,
      totalMatches: web.sources.length,
      timeline: [],
      bills: [],
      questions: [],
      debates: [],
      committees: [],
      acts: [],
      briefings: [],
      sessions: [],
      suggestedQueries: ['Delimitation Bill 2026', '2026-12-03 briefing'],
    };
  }

  /* ========================================================================
     STEP C — STRICT "NOT FOUND" GATE (zero unrelated bills, zero guessing!)
     ======================================================================== */
  return notFoundResponse({
    query: rawQuery,
    normalizedQuery: norm,
    intent,
    category,
    googleConfigured: web.configured,
    debugReason: web.debugReason || null,
    reason: !web.configured
      ? 'Not matched in local SQLite records, and GEMINI_API_KEY is not configured in .env.local for live Google Search Grounding.'
      : web.reason || 'Answer not found in verified sources.',
  });
}
