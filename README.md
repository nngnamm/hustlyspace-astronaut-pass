# Hustlyspace — Astronaut Pass & Mission Radar

**1-Click CV Onboarding · Transparent Dual MCDA/WSM Matching · Bayesian Anti-Ghosting Trust · Organizer Fleet Radar**

[![Live Demo](https://img.shields.io/badge/Live_App-Vercel-000000?style=flat&logo=vercel)](https://hustlyspace-astronaut-pass.vercel.app/)
[![Backend API](https://img.shields.io/badge/API_Health-Render-46E3B7?style=flat&logo=render)](https://hustlyspace-astronaut-pass.onrender.com/api/v1/health)
[![Tests](https://img.shields.io/badge/pytest-28%2F28_passing-22c55e?style=flat)](./backend/tests)

## Live Deployment
- **Frontend (Vercel):** https://hustlyspace-astronaut-pass.vercel.app/
- **Backend API (Render):** https://hustlyspace-astronaut-pass.onrender.com
- **API Docs (Swagger):** https://hustlyspace-astronaut-pass.onrender.com/docs

---

## Core Architecture & Engineering Highlights

### 1. Hybrid CV Extraction & Privacy-First Pipeline (`backend/app/services/`)
- **Deterministic PDF Parser + Link Verification (`pdf_processor.py`, `link_verifier.py`):** Handles multi-column Vietnamese CVs, normalizes bare profile URLs (`github.com/user`, `linkedin.com/in/slug`) without false positives on plain keywords, and verifies GitHub/GitLab links via live HTTP checks (penalizing broken/404 links).
- **PII Redaction before LLM & DB:** Redacts Vietnamese phone numbers and personal emails (`[REDACTED_EMAIL]`), while preserving academic domain signals (`[REDACTED_EDU_EMAIL@*.edu.vn]`) for base trust scoring.
- **Vision Fallback & Multi-Tier Resilience (`cv_extractor.py`):** Automatically switches to Vision mode for scanned image-only PDFs, injects UTC date context to prevent timeline hallucinations, uses versioned SQLite SHA-256 caching (`v3:` → **0 tokens** on repeat uploads), and falls back across 4 Gemini tiers (`gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-3.6-flash` → `gemini-3.1-flash-lite`) before deterministic rule fallback.

### 2. Zero-Token Dual MCDA / Weighted Sum Model (`matcher.py`)
All team and competition rankings run deterministically at **0 AI tokens** with exact, auditable breakdown scores (no hidden post-multipliers):

- **Crew / Spaceship Matching (3-criteria WSM):**
  $$\text{CrewScore} = 0.40 \cdot \text{RoleComplement} + 0.35 \cdot \text{GoalTimeAlignment} + 0.25 \cdot \text{TrustScore}$$
- **Mission / Competition Matching (5-criteria WSM):**
  $$\text{MissionScore} = 0.35 \cdot S + 0.25 \cdot R + 0.20 \cdot E + 0.10 \cdot T + 0.10 \cdot C$$
  *(Skill 35%, Requirement 25%, Experience 20%, Timeline 10%, Category 10%)*

### 3. Bayesian Trust Engine & Organizer Fleet Radar
- **Anti-Ghosting Trust (`trust_engine.py`):** Cold-start prior mapped from verified CV signals, updated via Bayesian peer reviews; triggers `High Dropout Risk` red flags after 2+ dropouts, directly penalizing crew match scores and warning team leads.
- **Organizer Fleet Radar:** Aggregates live pool supply vs. open-seat demand across `Dev / Data / BA / Design` to surface bottleneck roles and launch-ready crews.

---

## Measured Benchmarks

| Metric | Observed Result |
|---|---|
| Live AI Extraction (Text EN / 2-Col VN) | `1.75s – 2.05s` · `1,769 – 2,428 tokens/CV` |
| Live AI Vision (Scanned Image-Only PDF) | `1.96s` · `2,432 tokens` |
| Repeat Upload (SHA-256 `v3:` Cache) & Matching Filters | `0 tokens` · instant recalculation |
| PII Leak Audit (`zero_gmail_leak`) | `100% pass` across all smoke modes |
| Automated Test Suite (`ruff` + `pytest`) | `28/28 passed` in `0.82s` |
| Frontend Production Bundle (`Vite + React + TS`) | `102.83 kB` gzipped |

---

## Local Development

```bash
# 1. Backend (FastAPI + SQLite + uv)
cd backend
cp .env.example .env   # add GEMINI_API_KEY
uv sync
uv run uvicorn app.main:app --reload --port 8000

# 2. Frontend (React + Vite)
cd ../frontend-integrated
npm install
npm run dev            # http://localhost:5173
```

## Verification Commands

```bash
cd backend && uv run ruff check . && uv run pytest -v
cd ../frontend-integrated && npm run build
```
