# LokLekha — Official Parliament Source & Ingestion Architecture

> **Status:** Honest Assessment & Server Pipeline Specification  
> **Frontend Path:** `/today/parliament` (Reader) · `/today/parliament/admin` (Review Console)

## 1. Official Portals Investigated

| Portal | URL | Observed Format & Reality |
|---|---|---|
| **Lok Sabha Main Portal** | https://sansad.in/ls | Public Digital Sansad web interface |
| **Lok Sabha Business** | https://sansad.in/ls/business | Daily Lists of Business, agendas, bulletins (PDF / web UI) |
| **Lok Sabha Debates** | https://sansad.in/ls/memberPortal/debates | Part 1 (Q&A) and Part 2 (Debates) downloadable documents |
| **Lok Sabha Questions** | https://sansad.in/ls/memberPortal/questions | Filterable Starred/Unstarred Q&A lists (PDF downloads) |
| **Parliament Digital Library** | https://elibrary.sansad.in/home | Historical and session debate PDF archive |
| **Rajya Sabha Main Portal** | https://sansad.in/rs | Council of States business, debates, questions, and bills |
| **PRS Legislative Research** | https://prsindia.org | **Secondary research only** (Session Track / Legislative Briefs) |

### Key Reality Findings
1. **No documented open public REST API** exists across `sansad.in` for automated browser-side consumption.
2. **CORS & document format constraints:** A static browser SPA cannot directly fetch `sansad.in` pages or parse scanned/formatted official PDFs cleanly without a server worker.
3. **Correction status matters:** Lok Sabha/Rajya Sabha frequently publish **uncorrected** debates first and **edited** debates later. LokLekha models `isUncorrectedRecord` and `versions[]` explicitly so revisions preserve full audit history.

## 2. What Works Right Now (Zero Fabrication)
- **Manual / Uploaded Ingestion** inside `/today/parliament/admin`:
  - Accepts `.txt`, `.html`, `.htm`, `.md`, `.json` uploads or pasted text from downloaded official PDFs.
  - Notes PDF filenames alongside the official source URL (`sansad.in` / `elibrary.sansad.in`).
  - Computes a **real SHA-256 hash** via Web Crypto (`crypto.subtle.digest`).
  - Detects **exact duplicates** (identical SHA-256) and **document revisions** (same URL with updated text → increments `v2`, `v3`, preserving prior version metadata).
  - Runs a **deterministic source-locked extractor** (`src/lib/documentIngestion.ts`) flagging candidate Starred/Unstarred Question numbers, Bill titles, Ministries, and `Shri/Smt./Dr.` mentions strictly quoted from the supplied text — marking every item **`unverified`**.
  - **Blocks publication** if zero sources exist, any development/discussion is unverified, or any factual item lacks a valid attached `sourceId`.
  - Exports/imports JSON archives adhering strictly to `DailyBriefingReport` (`src/data/briefingSchema.ts`).

## 3. Recommended Server-Side Pipeline (Future Backend Stage)
Keep all secrets (`GEMINI_API_KEY`, database service key) **strictly server-side** inside a Python/FastAPI worker:
1. **Fetch permitted official PDFs / HTML** politely on a scheduled job (respecting rate limits and portal terms).
2. **Compute SHA-256** and skip already-indexed documents unless content changed (create `version + 1`).
3. **Extract text & page numbers** (`pdfplumber` / `pypdf` for digital PDFs; OCR review queue for scanned archives).
4. **Draft structured JSON via Gemini API** (`response_schema` matching `DailyBriefingReport`), instructing the model to cite exact `source_id` + page excerpts and leave unknown fields empty rather than guessing.
5. **Save as `draft_generated` / `awaiting_verification`** in PostgreSQL/Supabase (RLS-protected admin role).
6. **Human Reviewer approves → `published`** — never auto-publish unreviewed AI interpretations.
