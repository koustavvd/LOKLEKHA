import { GoogleGenAI } from '@google/genai';
import { getIndexes, getTodayIst } from './snapshot.mjs';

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

function mapBillForAssistant(row) {
  const p = row.record || {};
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

async function queryGeminiWithSearch(userQuery) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return {
      configured: false,
      ok: false,
      reason: 'GEMINI_API_KEY is not configured on the server.',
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

export async function answerQuestion({ query, category = 'all' }) {
  const { snapshot, sessionsById, sittingByDate, briefingByDate } = getIndexes();
  const rawQuery = String(query || '').trim();
  const norm = normalizeQuery(rawQuery);
  const explicitDate = parseExplicitDate(norm);
  const intent = classifyIntent(norm, explicitDate, category);
  const entityTokens = extractEntityTokens(norm);
  const todayIst = getTodayIst();
  const googleConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());

  // A1. Exact YYYY-MM-DD Date Briefing
  if (intent === 'DATE_BRIEFING' && explicitDate) {
    const sd = sittingByDate.get(explicitDate) || null;
    const session = sd ? sessionsById.get(sd.session_id) || null : null;
    const br = briefingByDate.get(explicitDate) || null;
    const allQs = snapshot.questions.filter((q) => q.date_iso === explicitDate);
    const allDebs = snapshot.debates.filter((d) => d.date_iso === explicitDate);
    const allComms = snapshot.committeeReports.filter((c) => c.date_iso === explicitDate);
    const billRows = snapshot.bills.filter((b) => b.introduction_date === explicitDate);
    const total = allQs.length + allDebs.length + allComms.length + billRows.length;

    if (total > 0 || br) {
      const qs = allQs.slice(0, 12);
      const debs = allDebs.slice(0, 10);
      const comms = allComms.slice(0, 8);
      const parts = [];
      if (allQs.length) parts.push(`${allQs.length} Q&A record(s)`);
      if (allDebs.length) parts.push(`${allDebs.length} debate/bulletin record(s)`);
      if (allComms.length) parts.push(`${allComms.length} committee report(s)`);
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

      const answer = `${explicitDate} (${session?.session_label || br?.session_name || 'Parliamentary Sitting'}): ${parts.join(', ')}. Draft awaiting human verification; Rajya Sabha daily proceedings pending sync.`;

      return {
        status: 'ok',
        source: 'loklekha_sqlite',
        googleGroundingConfigured: googleConfigured,
        query: rawQuery,
        normalizedQuery: norm,
        intent,
        category,
        abstained: false,
        confidencePill: 'ARCHIVE-GROUNDED · VERIFIED SNAPSHOT',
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
        bills: billRows.map(mapBillForAssistant),
        questions: qs,
        debates: debs,
        committees: comms,
        acts: [],
        briefings: br ? [br] : [],
        sessions: [],
        suggestedQueries: ['2026-08-12 briefing', 'Delimitation Bill 2026'],
      };
    }
  }

  // A2. SESSION_CALENDAR
  if (intent === 'SESSION_CALENDAR') {
    const requestedHouse = /rajya\s+sabha/i.test(norm) ? 'Rajya Sabha' : 'Lok Sabha';
    const sessionNoMatch = norm.match(/\bsession\s+(\d{1,2})\b/);

    if (sessionNoMatch) {
      const sNo = Number(sessionNoMatch[1]);
      const match = snapshot.sessions.find((s) => s.lok_sabha_no === 18 && s.session_no === sNo);
      if (match) {
        const upcoming = snapshot.sessionCalendar
          .filter((r) => r.house === 'Lok Sabha' && r.date >= todayIst && r.status === 'scheduled')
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
          confidencePill: 'ARCHIVE-GROUNDED · VERIFIED SNAPSHOT',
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

    const wantsFutureYearBeyondCal = norm.match(/\b(202[7-9]|2030)\b/);
    const upcomingList = !wantsFutureYearBeyondCal
      ? snapshot.sessionCalendar
          .filter((r) => r.house === requestedHouse && r.date >= todayIst && r.status === 'scheduled')
          .slice(0, 6)
      : [];
    const nextRow = upcomingList[0] || null;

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

      return {
        status: 'ok',
        source: 'loklekha_sqlite',
        googleGroundingConfigured: googleConfigured,
        query: rawQuery,
        normalizedQuery: norm,
        intent,
        category,
        abstained: false,
        confidencePill: 'ARCHIVE-GROUNDED · VERIFIED SNAPSHOT',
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

    const houseCal = snapshot.sessionCalendar.filter((r) => r.house === requestedHouse);
    const lastDate =
      houseCal.length > 0
        ? houseCal[houseCal.length - 1].date
        : snapshot.sittingDates[0]?.date_iso || '2026-12-30';
    const answer = `No upcoming sitting dates have been officially published yet after ${lastDate}. Official notices appear on [sansad.in](https://sansad.in/ls) and [mpa.gov.in](https://www.mpa.gov.in/whats-new) once summoned.`;

    return {
      status: 'ok',
      source: 'loklekha_sqlite',
      googleGroundingConfigured: googleConfigured,
      query: rawQuery,
      normalizedQuery: norm,
      intent,
      category,
      abstained: false,
      confidencePill: 'ARCHIVE-GROUNDED · VERIFIED SNAPSHOT',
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

  // A3. Strict WHOLE-WORD entity search
  if (
    intent !== 'GENERAL_WEB' &&
    intent !== 'HOUSE_COMPOSITION' &&
    intent !== 'SESSION_CALENDAR' &&
    entityTokens.length > 0
  ) {
    const billMatches = [];
    for (const row of snapshot.bills) {
      const score = scoreWholeWord(`${row.official_title} ${row.ministry || ''}`, entityTokens);
      if (score >= 4) billMatches.push({ score, ...mapBillForAssistant(row) });
    }
    billMatches.sort((a, b) => b.score - a.score || (b.introductionDate || '').localeCompare(a.introductionDate || ''));

    const qMatches = [];
    for (const r of snapshot.questions) {
      const score = scoreWholeWord(`${r.subject} ${r.asked_by || ''} ${r.ministry || ''}`, entityTokens);
      if (score >= 4) qMatches.push({ score, ...r });
    }
    qMatches.sort((a, b) => b.score - a.score || (b.date_iso || '').localeCompare(a.date_iso || ''));

    const dMatches = [];
    for (const r of snapshot.debates) {
      const score = scoreWholeWord(`${r.title} ${r.debate_type || ''} ${JSON.stringify(r.participants || [])}`, entityTokens);
      if (score >= 4) dMatches.push({ score, ...r });
    }
    dMatches.sort((a, b) => b.score - a.score || (b.date_iso || '').localeCompare(a.date_iso || ''));

    const cMatches = [];
    for (const r of snapshot.committeeReports) {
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
        confidencePill: 'ARCHIVE-GROUNDED · VERIFIED SNAPSHOT',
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

  // Step B — Gemini + Google Search Grounding (+ graceful 429 ai_general retry)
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

  // Step C — Strict NOT_FOUND gate
  return notFoundResponse({
    query: rawQuery,
    normalizedQuery: norm,
    intent,
    category,
    googleConfigured: web.configured,
    debugReason: web.debugReason || null,
    reason: !web.configured
      ? 'Not matched in local LokLekha archive, and GEMINI_API_KEY is not configured on the server for live Google Search Grounding.'
      : web.reason || 'Answer not found in verified sources.',
  });
}
