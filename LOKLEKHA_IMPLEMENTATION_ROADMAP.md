# LOKLEKHA — Implementation Roadmap & Technical Audit
**Foundation Plan · Feature-by-Feature Delivery Sequence**

> **Status:** Phase 0 Complete (Audit & Documentation)  
> **Guiding Rule:** Build, source-verify, and test **one feature at a time** starting with **Daily Parliament Briefing**. Never populate features with fabricated political data.

---

## 1. Current Workspace Audit (Verified State)

### A. Active Cinematic Landing Page (`C:\Users\dashk\.gemini\antigravity\scratch\selene`)
| Area | Current State |
|---|---|
| **Framework & Build** | Vite `6.4.6` · React `19.1.0` · TypeScript `~5.8.2` (`tsc --noEmit`) · Tailwind CSS v4 (`@tailwindcss/vite`) |
| **Animation & Scroll** | GSAP `3.15.1` (`ScrollTrigger`, `scrub: true`) + Lenis `1.3.11` (`lerp: 0.09`, `wheelMultiplier: 0.95`) synced via `gsap.ticker` |
| **Rendering Engine** | Zero-lag GPU `<canvas>` frame-sequence scrubber (`src/components/FinalHero.tsx`) drawing **240** supersampled `1920×1080` WebP frames (`public/assets/frames/f_000.webp`..`f_239.webp`, `25.68 MB` total, avg `109.6 KB/frame`) with stride-first progressive loading and sliding-window `ImageBitmap` GPU cache |
| **Active Source Files** | `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/components/FinalHero.tsx`, `src/components/GlobalChrome.tsx`, `src/components/AshokaChakra.tsx` |
| **UI State** | Ultra-clean entrance only: borderless top-left `LOKLEKHA` + 24-spoke Chakra, single bottom-right chapter pill (`01 · SANSAD BHAVAN` → `04 · ROADMAP 2027–2047`), `2px` Tricolour-to-Gold bottom progress rule. Overlay text/nav system removed per instruction. |
| **Design Tokens** | Obsidian Espresso `#0F0B08`, Brushed Gold `#D4A24C`, Champagne Gold `#E9C274`, Warm Ivory `#F6F0E4`, Muted Saffron `#E07820`, India Green `#1B6B3A`, Ashoka Blue `#1A365D`; fonts `Michroma`, `Cormorant Garamond`, `Manrope`, `IBM Plex Mono` |
| **Backend / Database / Auth** | **None yet** (pure static frontend) |
| **Routing / Multi-page** | **None yet** inside `selene/` |

### B. Technical Debt & Unused Files Identified in `selene/`
| Item | Issue | Recommended Cleanup (When Approved) |
|---|---|---|
| `src/content.ts` | Unused legacy module referencing deleted anchors (`#master-hero`, `#chapter-02`, `#chapter-04`, `#chapter-05`) | Delete or replace when building the real application data contracts |
| `src/hooks/useFitText.ts`, `useReducedMotion.ts` | Legacy SELENE helpers, currently unimported | Remove or selectively reuse during app development |
| `src/lib/math.ts`, `src/lib/scroll.ts` | Legacy SELENE rAF loop, superseded by GSAP + Lenis in `App.tsx` | Remove to prevent two competing scroll loops |
| `public/assets/*.mp4` | `chakra-journey.mp4` (`21.7 MB`), `loklekha-master.mp4` (`38.8 MB`), `loklekha-scroll.mp4` (`18.2 MB`), `loklekha-final.mp4` (`45.4 MB`) — none referenced by active canvas engine | Archive outside `public/` or delete unused old clips to cut repo/deploy bloat by ~124 MB |
| `public/media/*.webp` | `ashoka-stambh-4k.webp`, `chakra-poster.webp`, `master-poster.webp`, `video-poster.webp`, `og.jpg` — only `final-poster.webp` is actively used (`og.jpg` unused in `<meta>`) | Keep `final-poster.webp`; archive unused posters |
| `package.json` metadata | `"name": "lunar"` (leftover from SELENE scaffold) | Rename to `"loklekha"` when cleaning project config |

### C. Existing Sibling Projects (Untouched)
- **`C:\Users\dashk\.gemini\antigravity\scratch\loklekha-dashboard-v1`** — Earlier Next.js `16.5.3` + React `19.3.1` + Tailwind `4.3.3` + Recharts `3.11.3` + Lucide `1.96.0` App Router scaffold containing **28 route shells** (`/politics/*`, `/governance/*`, `/accountability/*`, `/research/*`, `/citizens/*`).
- **`C:\Users\dashk\.gemini\antigravity\scratch\loklekha`** — Earlier standalone Vite project scaffold.

### D. Critical Pre-Development Architecture Decision (Must Resolve Before Phase 1)
Decide **one** canonical repository strategy so code isn't split across two frameworks:
- **Recommended:** Keep `selene/` purely as the lightweight cinematic entrance (or route `/` to the entrance and `/app/*` or a dedicated subdomain/Next.js app to the working public-record platform), **using Next.js App Router (`loklekha-dashboard-v1/` or fresh `apps/web`) for the data-journalism platform** because Daily Parliament Briefings, Bills, MP Profiles, and Public Money strongly benefit from SSR/ISR, clean SEO URLs, canonical OG metadata, and server-side API secret isolation.
- **Alternative:** Add `react-router` inside `selene/` for a single-repo SPA if static client-only hosting is preferred initially (note: requires a separate backend API from day one for SSR/SEO and key safety).

---

## 2. Development Phases & Feature Dependency Graph

```mermaid
flowchart TD
    P0["Phase 0: Foundation & Audit<br/>(Docs + Architecture Decision + Data Contracts)"] --> P1["Phase 1: Daily Parliament Briefing<br/>(MVP — First Functional Feature)"]
    P1 --> P2["Phase 2: Parliament Explorer<br/>(Houses, Sessions, Proceedings, Q&A)"]
    P2 --> P3["Phase 3: Bill Tracker<br/>(Lifecycle, Clauses, Votes, Status)"]
    P2 --> P4["Phase 4: MP Profiles<br/>(Constituencies, Questions, Speeches, Committees)"]
    P4 --> P5["Phase 5: Political Parties<br/>(Profiles, Activity, Documented Positions)"]
    P3 --> P5
    P2 --> P6["Phase 6: Public Money<br/>(Union Budget, Schemes, CAG Audits)"]
    P6 --> P7["Phase 7: Government & Ministries<br/>(Portfolios, Circulars, Implementation)"]
    P4 --> P8["Phase 8: Elections<br/>(Results, Constituencies, Affidavits, History)"]
    P3 --> P9["Phase 9: Research & Explainers<br/>(Cross-Domain Dossiers & Briefings)"]
    P6 --> P9
    P4 --> P10["Phase 10: Citizen Tools<br/>(Rep Finder, Watchlist, Delivery)"]
    P5 --> P10
    P8 --> P10
```

---

## 3. Feature-by-Feature Implementation Plan

### Phase 0 — Architecture, Schemas & Source Registry *(Before Feature Code)*
- **Goal:** Lock repo structure, shared TypeScript domain types, citation schema, and honest empty-state UI primitives.
- **Frontend:** Design-system tokens for **light archival reading surfaces** (`#FBF8F3` paper, `#1F1915` ink, hairline rules), evidence-type badge component (`Official Record` / `Government Claim` / `Opposition Statement` / `Independent Research` / `LokLekha Analysis` / `AI-Assisted`), reusable `SourceCitation`, `EmptyState`, and `DataStatusBanner`.
- **Backend / Data:** Define canonical PostgreSQL / Supabase schemas for:
  - `sources` (issuer, URL, document type, publication date, retrieved timestamp, verification status, checksum)
  - `parliament_sessions`, `sittings`, `proceedings`, `debates`, `questions`
  - `bills`, `bill_events`, `votes`
  - `persons` (MPs), `parties`, `constituencies`, `ministries`, `committees`
  - `briefings` (daily entries referencing underlying `source_id` records)
  - `budget_lines`, `schemes`, `audit_reports`
- **Exit Criteria:** Zero fake data committed; schema migrations run cleanly; shared citation component verified.

### Phase 1 — **Daily Parliament Briefing** *(FIRST Functional Feature)*
- **Why First:** Delivers immediate daily citizen value, validates the entire source-first ingestion → editorial review → citation display pipeline on a compact surface.
- **Frontend:**
  - Archive date picker + clear session status banner (`In Session` / `Recess` / `Adjourned` / `No sitting recorded`)
  - Structured briefing sections: *Key Highlights* · *Lok Sabha Summary* · *Rajya Sabha Summary* · *Notable Questions & Replies* · *Bills Moved Today* · *Who Spoke* · *Why This Matters to Citizens* · *Primary Sources*
  - Inline expandable citation drawer showing document issuer, date, and external official link
  - Clear label when any summary uses AI-assisted drafting alongside human verification status
- **Backend:**
  - FastAPI (Python) or Next.js server route handler reading from PostgreSQL/Supabase
  - Human-in-the-loop editorial workflow state (`draft` → `fact_checked` → `published`) so unverified text never goes live
- **Dependencies:** Phase 0 (`sources`, `briefings`, `sittings`).
- **Testing:** Verify non-session empty state, missing-source guard (cannot publish claim without `source_id`), mobile/desktop reading width (`62–72ch`), keyboard accessibility, and zero console errors.

### Phase 2 — Parliament Explorer
- **Scope:** Lok Sabha & Rajya Sabha directories, sitting calendar, daily Order Papers, searchable debates, Starred/Unstarred Q&A explorer, parliamentary schedules.
- **Backend:** Full-text PostgreSQL search (`tsvector` + GIN index) across proceedings, questions, and debates with filters by House, session, ministry, date, and member.
- **Dependencies:** Phase 1 (`sittings`, `proceedings`, `questions`, `sources`).

### Phase 3 — Bill Tracker
- **Scope:** Searchable bill index, stage progression timeline, bill detail view, clause-level plain-language summaries, supporting/critical debate viewpoints, voting & assent status.
- **Backend:** Structured `bill_events` timeline linked to source PDFs (Bill as introduced, Committee Report, Act in Gazette).
- **Dependencies:** Phase 2 (`House`, `debates`, `votes`).

### Phase 4 — MP Profiles
- **Scope:** Individual Lok Sabha / Rajya Sabha member pages, constituency, term, party, official attendance (with explicit methodological caveat for Ministers/exemptions), questions, speeches, committee memberships, recorded votes.
- **Dependencies:** Phase 2 & 3 (`questions`, `debates`, `votes`).

### Phase 5 — Political Parties
- **Scope:** National & regional party profiles, official recognition status, current seat counts from official House/ECI sources, parliamentary participation roll-ups, dated/cited public positions.
- **Dependencies:** Phase 3 & 4.

### Phase 6 — Public Money
- **Scope:** Union Budget allocations (BE / RE / Actuals), ministry-wise expenditure breakdowns, major schemes, CAG audit report summaries with finding status & source PDFs.
- **Charts:** Clean Recharts visualizations **only** when backed by verified official series; explicit units, fiscal year, and source footnote directly beneath every chart.
- **Dependencies:** Phase 0 (`sources`, `ministries`) & Phase 2.

### Phase 7 — Government & Ministries
- **Scope:** Cabinet & ministry directory, policy notifications, Gazette circulars, scheme objectives vs. audited/reported progress.
- **Dependencies:** Phase 6 (`ministries`, `schemes`, `budget_lines`).

### Phase 8 — Elections
- **Scope:** Historical Lok Sabha & Assembly results, constituency pages, candidate filings/affidavits sourced strictly from ECI, turnout & seat history.
- **Dependencies:** Phase 4 (`constituencies`, `persons`, `parties`).

### Phase 9 — Research & Explainers
- **Scope:** Long-form, source-backed explainers across Economy, Education, Healthcare, Employment, Agriculture, Infrastructure, Foreign Affairs, and Constitutional institutions.
- **Template:** `Summary → Background → Verified Data → Open Questions → Sources`.
- **Dependencies:** Phase 3 & 6 (embeds live cited references).

### Phase 10 — Citizen Tools
- **Scope:** Representative Finder (constituency / PIN lookup), Follow & Watchlist (authenticated Supabase user preferences), glossary of parliamentary terms, opt-in Daily/Weekly briefing email delivery (real backend mailer only — never fake "subscribed" state).
- **Dependencies:** Phase 4, 5, 8 + Auth/Email infrastructure.

---

## 4. Official & Reliable Data Source Strategy

> **Important:** Verify terms of use, robots/rate limits, and redistribution guidelines before automating any ingestion job. Never invent fallback data when an upstream source changes format or goes offline.

| Domain | Primary Official / Trusted Sources | Format / Access Reality |
|---|---|---|
| **Parliament Proceedings, Q&A, Attendance** | Digital Sansad (`sansad.in`), Lok Sabha & Rajya Sabha portals | HTML / PDF daily synopses, verbatim debates, Q&A tables (requires resilient parsing + human QA) |
| **Bills & Legislation** | Digital Sansad Bills Portal, India Code (`indiacode.nic.in`), eGazette (`egazette.gov.in`) | PDF texts, Gazette notifications, stage metadata |
| **Independent Parliamentary Reference** | PRS Legislative Research (`prsindia.org`) — strictly attributed as `Independent Research` | Structured legislative/session summaries (credit & verify reuse terms) |
| **Union Budget & Expenditure** | India Budget (`indiabudget.gov.in`), Controller General of Accounts (`cga.nic.in`), Open Government Data (`data.gov.in`) | PDF / CSV / Excel budget statements & demands for grants |
| **Audits** | Comptroller and Auditor General (`cag.gov.in`) | PDF audit reports (report number, year, ministry, findings) |
| **Government Decisions & Schemes** | Press Information Bureau (`pib.gov.in`), Ministry portals, Cabinet Secretariat | Press releases (tagged `Government Claim`, cross-linked to Gazette where notified) |
| **Elections & Affidavits** | Election Commission of India (`eci.gov.in`) | Official results, statistical reports, Form 26 affidavits |

### Ingestion & AI Guardrails
- Store raw snapshot URL, retrieval date, and document hash for every ingested file.
- **No frontend API keys:** Gemini API, database service keys, and mail credentials live strictly server-side (FastAPI / server actions).
- **AI Drafting Rule:** Any Gemini-assisted summary (e.g., condensing a 60-page debate PDF into draft bullet points) must:
  1. Quote or reference exact source pages/paragraphs.
  2. Enter `draft` review state before publication.
  3. Display an explicit `AI-Assisted Summary` badge if published with AI assistance.
  4. Never fabricate speaker claims, bill outcomes, or statistics absent from the supplied document.

---

## 5. Target Technical Stack

| Layer | Planned Technology | Purpose |
|---|---|---|
| **Cinematic Entrance** | Existing Vite 6 + React 19 + TS + GSAP + Lenis (`selene/`) | Preserved 60fps opening film |
| **Working Web App** | Next.js App Router + TypeScript + Tailwind CSS v4 + Recharts + Lucide | SSR/ISR public-record pages, SEO URLs, accessible data tables & charts |
| **Backend API & Ingestion** | Python + FastAPI (scheduled ingestion, PDF parsing, citation validation) | Separates data pipelines and AI orchestration cleanly from UI |
| **Database & Auth** | PostgreSQL via Supabase (RLS enabled for Watchlist / user tools) | Structured relational records, full-text search, audit logs |
| **AI Assistance** | Gemini API (server-side only, grounded against fetched source text) | Drafting plain-language summaries & search synthesis |
| **Hosting & Observability** | Static/edge frontend + containerised FastAPI + uptime/parse-failure alerts | Reliable updates and immediate detection of broken upstream parsers |

---

## 6. Testing & Quality Gates (Every Phase)

Before marking any feature complete:
1. **Type & Build Gate:** `tsc --noEmit` (0 errors) + clean production build (`vite build` / `next build`).
2. **Data Integrity Gate:** Every displayed number, date, quote, or status traces to a real `source_id` — zero fabricated placeholders, explicit empty states verified.
3. **Neutrality Gate:** Review headings, summaries, and badges for neutral, non-partisan language separating facts, claims, and analysis.
4. **Browser & Responsive QA:** Verify at `390px` (mobile), `768px` (tablet), `1280px`, and `1920px` with zero horizontal overflow and zero JS console errors.
5. **Accessibility Gate:** Semantic headings, keyboard navigation, focus rings, readable contrast (`≥ 4.5:1`), `prefers-reduced-motion` honoured.
6. **API/Security Gate:** No secrets in frontend bundle; server-side validation and error boundaries handle upstream outages gracefully.
