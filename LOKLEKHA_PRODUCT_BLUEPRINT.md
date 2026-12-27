# LOKLEKHA — Product Blueprint
**Read the Republic** · Independent Indian Public-Record & Governance Intelligence Platform

> **Status:** Foundation Document (Phase 0)  
> **Scope:** Defines product vision, principles, complete feature ecosystem, navigation, user journey, design philosophy, and long-term direction. Does not prescribe fabricated data or premature feature implementation.

---

## 1. Product Purpose

**LokLekha** is an independent, non-partisan Indian public-information and accountability platform designed to make India's Parliament, political system, government decisions, public expenditure, legislation, and governance understandable to ordinary citizens.

It is **not** a breaking-news website, a political commentary blog, or a generic KPI dashboard. It is a **source-first public record**: a place where a citizen can verify what happened, read plain-language explanations, and trace every factual claim back to an official document or named independent source.

### Core Questions LokLekha Answers
1. What happened in India's Parliament today?
2. What are elected representatives actually doing in the House and committees?
3. What are political parties doing and what positions have they documented?
4. What bills and laws are being introduced, debated, amended, or passed?
5. How is public money allocated, spent, and audited?
6. What are Union ministries and departments deciding and implementing?
7. How do government decisions and laws affect ordinary citizens?
8. Where can a citizen verify the original primary document or official record?

---

## 2. Target Audience

| Audience | Core Need | Primary Entry Point |
|---|---|---|
| **Ordinary Citizens** | Clear, jargon-free daily understanding of decisions affecting daily life | Daily Parliament Briefing & Citizen Tools |
| **Students, Educators & Researchers** | Structured parliamentary history, bills, citations, and downloadable public records | Parliament Explorer, Bill Tracker, Research |
| **Journalists & Fact-Checkers** | Fast access to primary documents, dates, House transcripts, and CAG findings | Source-first search, Bills, Public Money |
| **Civil Society & Policy Practitioners** | Tracking legislative stages, ministry implementation, and expenditure gaps | Bill Tracker, Ministries, Public Money |
| **First-Time Voters** | Neutral constituency context, MP records, and election history | Representative Finder, Elections, MP Profiles |

---

## 3. Core Product Principles (Non-Negotiable)

1. **Non-Partisan:** Never promote, endorse, attack, or frame any political party or politician with loaded language. Equal evidentiary standard across Treasury and Opposition benches.
2. **Source-First:** Every factual claim, statistic, vote count, bill status, speech summary, or expenditure figure must carry an attached source citation, original document link (when available), and publication/retrieval date.
3. **Transparent Evidence Typing:** Every record and card must visibly distinguish:
   - `Official Record` (e.g., Lok Sabha / Rajya Sabha proceedings, Gazette, Budget documents, CAG reports)
   - `Government Claim` (e.g., PIB press releases, ministry announcements)
   - `Opposition / Party Statement` (documented statements with date and speaker)
   - `Independent Research` (e.g., PRS, peer-reviewed or institutional analyses)
   - `LokLekha Analysis` (plain-language synthesis clearly attributed to the platform)
   - `AI-Assisted Summary` (clearly labelled; **never** presented as an official statement or parliamentary record)
4. **Understandable:** Plain, concise English (with future Hindi / regional language support) explaining parliamentary procedures, statutory clauses, and budget mechanics without dumbing down nuance.
5. **Accurate — Zero Fabrication:** Never invent parliamentary sittings, statistics, quotes, MP attendance, votes, expenditure figures, or party positions. Where data is unavailable or not yet connected, render an honest, explicit empty state.
6. **Useful:** Every screen, table, chart, and summary must solve a real civic comprehension task — never decorative metrics or vanity dashboards.

---

## 4. Complete Feature Ecosystem (A–J)

### A. Parliament
- **Lok Sabha & Rajya Sabha** views with session status, sitting calendars, and daily business lists
- Daily parliamentary proceedings and Order Papers
- Debates and discussions (Zero Hour, Calling Attention, Short Duration, Special Mentions)
- Questions & Answers (Starred / Unstarred, ministry addressed, member asking, reply document)
- Members' participation summaries (where official records exist)
- Parliamentary schedules and upcoming business
- Bills and voting records (voice vote vs. division counts)

### B. Daily Parliament Briefing *(First Functional Feature — MVP)*
- Concise daily summary of both Houses (or clear "Parliament not in session" state)
- Important discussions and key exchanges
- Who spoke and what was discussed (neutral, sourced attribution)
- Notable questions raised and ministerial responses
- Bills introduced, debated, amended, or passed
- **"Why this matters to citizens"** — plain-language practical impact, clearly separated from the official record
- Direct links to original source documents (Order Paper, Synopsis, Debates PDF, PIB, Bill text)

### C. Political Parties
- National and regional party directories
- Structured party profiles (founded date, recognition status, current House representation from official ECI/Parliament records)
- Documented parliamentary activity summaries
- Public positions and documented statements (dated, cited)
- Historical records and manifesto/policy archives

### D. Politicians & MPs
- Individual MP profiles (Lok Sabha and Rajya Sabha)
- Constituency / State represented and current term
- Party affiliation and party-change history (if recorded officially)
- Attendance (strictly where official House records are published, with Ministers/exceptions noted)
- Parliamentary questions asked, speeches, debates, and Private Members' Bills
- Committee memberships
- Voting records (strictly where division records exist)

### E. Bills & Legislation
- Bill metadata (title, type, House of introduction, ministry, introduction date, official bill number)
- Visual legislative lifecycle (Draft / Introduced → Standing Committee → Consideration → Passed House 1 → House 2 → Assent → Gazette / Rules)
- Debate history and committee report links
- Voting and passage details
- Current legal status
- Plain-language explanation: **what the bill changes, who it affects, and key contested/debated provisions** (neutral framing of both supporting and critical arguments)

### F. Public Money
- Union Budget explorer (Receipts, Expenditure, Capital vs. Revenue, Deficit indicators)
- Ministry-wise and department-wise allocations vs. Revised Estimates vs. Actuals
- Major public schemes (allocation, utilisation, official status)
- Audits and **CAG (Comptroller and Auditor General)** findings with report citations
- Plain-language explainers connecting rupee figures to public services

### G. Government & Ministries
- Central government overview (Cabinet structure and portfolios)
- Ministries and attached departments
- Key policies, circulars, notifications, and Cabinet decisions (with Gazette / PIB citations)
- Major government schemes and stated objectives
- Implementation and progress tracking (explicitly separating stated targets from audited/verified outcomes)

### H. Elections
- Official election results (Lok Sabha & Assembly, historical comparisons)
- Constituency profiles and demographic context from official census/ECI records
- Candidate information (sourced strictly from official ECI filings/affidavits)
- Historical election timelines and voter turnout
- Political representation breakdowns

### I. Research & Explainers
- Structured, citation-backed briefings across core national domains:
  - Economy · Education · Healthcare · Employment · Agriculture · Infrastructure · Foreign Affairs · Constitutional & Institutional Issues
- Explainer templates that always show: **Summary → Background → What Official Data Shows → Open Questions → Sources**

### J. Citizen Tools
- **Find Your Representative** (by constituency, state, or PIN/lookup mapping)
- Follow politicians, parties, bills, ministries, and topics
- **Personal Watchlist** (saved records and status change alerts)
- Citizen-focused plain-language glossaries & procedure explainers
- Daily / Weekly Briefing delivery preferences (only activated once real backend delivery exists)

---

## 5. Dual-Surface Architecture & Navigation Structure

LokLekha deliberately separates its **Identity Entrance** from its **Working Public-Record Application**:

1. **Surface 1 — The Cinematic Entrance (Already Built in `selene/`)**
   - Uninterrupted 60fps scroll-scrubbed documentary film (`Sansad Bhavan → Bharat Grounded → Chanakya & the Pustak → Roadmap 2027–2047`).
   - Remains clean, minimal, and uncrowded — establishing civic gravitas without cluttering the film with dashboards or text overlays.
   - Provides a clear handoff entry point into the working application once built.

2. **Surface 2 — The Working Application (To Be Built Next)**
   - Clean, high-readability editorial data-journalism interface inspired by the calm authority of **Bloomberg, Financial Times, Reuters, and Our World in Data** — never copied, never cluttered.
   - Proposed primary navigation (aligned directly to Sections A–J):
     - **Briefing** *(Default working homepage — Daily Parliament Briefing)*
     - **Parliament** *(Houses, Proceedings, Debates, Q&A, Schedules)*
     - **Legislation** *(Bill Tracker, Laws, Voting Records)*
     - **People & Parties** *(MP Profiles, Political Parties, Elections)*
     - **Public Money** *(Union Budget, Ministries, Schemes, CAG Audits)*
     - **Research** *(Explainers & Topic Dossiers)*
     - **Citizens** *(Representative Finder, Watchlist, Glossary)*
     - **Global Search** *(Unified search across Bills, MPs, Parties, Ministries, Briefings, and Topics)*

*(Note: During audit we confirmed an earlier Next.js 16 route scaffold already exists separately in `loklekha-dashboard-v1/` with 28 placeholder App Router pages. Phase 0/1 decision should explicitly confirm whether the working application grows inside `loklekha-dashboard-v1/` with `selene/` as the entrance, or unifies under one framework.)*

---

## 6. Proposed User Journey

```mermaid
flowchart LR
    A["Cinematic Entrance<br/>(selene/ 60fps Film)"] --> B["Daily Parliament Briefing<br/>(What happened today?)"]
    B --> C["Bill Tracker / Q&A / Debate<br/>(What changed & who spoke?)"]
    B --> D["MP / Party Profile<br/>(Who represents me?)"]
    C --> E["Original Official Source<br/>(PDF / Gazette / Sansad / CAG)"]
    D --> E
    C --> F["Public Money & Ministries<br/>(How is it funded & executed?)"]
    F --> E
    B --> G["Personal Watchlist<br/>(Follow issue over time)"]
```

1. **Orient:** Citizen enters through the calm cinematic opening (or bookmarks directly to the **Daily Parliament Briefing**).
2. **Understand Today:** Reads a concise, neutral, scannable daily brief separated clearly into *Official Record* vs. *Why It Matters*.
3. **Inspect Depth:** Clicks through any mentioned **Bill**, **MP**, **Ministry**, or **Budget item** to see structured timelines, history, and context.
4. **Verify Primary Evidence:** Opens the attached original source citation (date, issuing institution, document reference, external official URL).
5. **Follow Over Time:** Saves items to a **Watchlist** or revisits the **Research & Explainers** dossiers as issues evolve.

---

## 7. Design Direction for the Working Platform

| Principle | Application Standard |
|---|---|
| **Visual Identity** | Warm archival editorial identity carried over from the entrance — deep obsidian/ink typography, parchment/ivory reading surfaces (`#F6F0E4` / `#FBF8F3`), restrained brushed gold (`#D4A24C`), Ashoka Chakra blue (`#1A365D`), muted saffron (`#E07820`), and forest green (`#1B6B3A`) strictly as semantic accents |
| **Typography** | **Cormorant Garamond** (editorial display & section headlines) · **Manrope** (highly legible body prose) · **IBM Plex Mono** (dates, bill numbers, House tags, rupee amounts, tabular numerals) |
| **Information Density** | Calm, generous line lengths (`62–72ch` prose), strong hairline rules, tabular tables, restrained borders, zero cluttered card-inside-card boxes |
| **Evidence Styling** | Distinct, quiet pill/tag system separating `Official Record`, `Government Claim`, `Opposition Statement`, `Independent Research`, `Analysis`, and `AI-Assisted` |
| **Empty States** | Honest institutional notices (e.g., *"Data source not connected yet"* or *"Parliament is currently not in session"*), never fake statistics or placeholder political figures |
| **Avoid** | Generic SaaS admin dashboards · decorative charts without real data · excessive rounded cards · neon/partisan party-coloured themes · tiny unreadable text · distracting animations inside reading views |

---

## 8. Long-Term Vision

Over time, LokLekha aims to become India's trusted **civic memory and public-accountability archive** — connecting daily parliamentary events, statutory legislation, public budgets, ministry implementation, CAG audits, and electoral history into a single searchable, citation-verified record that every Indian citizen can read, question, and independently verify.
