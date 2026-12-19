# Hustlyspace Astronaut Pass & Mission Radar — Backend (HACK@HUSTLY 2026)

Production-ready FastAPI backend powering **Hustlyspace Astronaut Pass & Mission Radar**:

- **Zero-Cost PDF Preprocessor (`PyMuPDF`)**: Column-aware extraction for Vietnamese 2-column Canva/Figma CVs, hidden PDF hyperlink annotation extraction, deterministic base trust signals, phone PII redaction, and 150 DPI JPEG vision fallback for scanned PDFs.
- **Single-Shot Hybrid CV Extractor (`google-genai`)**: SHA-256 SQLite caching, structured Pydantic output grounded in a 23-key canonical skill taxonomy, real token telemetry, and transparent bilingual rule-based fallback when Gemini is unavailable.
- **Deterministic Complementary Matcher**: Zero-LLM real-time Crew & Mission scoring with open-seat complementarity, hard mismatch penalty (`0.35x`), launch-ready last-seat boost (`+0.03`), and Vietnamese NLG explanations.
- **Bayesian Trust Engine**: Cold-start prior mapping (`40..100 -> 3.20..4.60`), Bayesian smoothing (`m = 2.0`), tier badge assignment, and anti-ghosting red flag (`>= 2` dropouts).
- **SQLite WAL Persistence**: Zero external DB server required; session-isolated crew joins and peer reviews keyed by `astronaut_id`.

## Prerequisites

- Python 3.12
- [`uv`](https://docs.astral.sh/uv/)

## Quick Start

```bash
cd backend
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env for live AI extraction
uv sync --dev
uv run uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | `""` | Google Gemini API key (empty triggers transparent `rule_fallback` mode) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name for single-shot structured extraction |
| `ALLOWED_ORIGINS` | `*` | Comma-separated CORS origins or `*` |
| `DATABASE_PATH` | `./data/hustly.db` | Path to SQLite WAL database file |
| `MAX_PDF_MB` | `5` | Maximum PDF upload size in MB |
| `SKIP_LIVE_LINK_CHECK` | `false` | Skip live HTTP anti-spoofing link verification (true in offline tests) |
| `LINK_VERIFY_TIMEOUT_SEC` | `2.0` | Timeout per link for async HTTP HEAD/GET verification |
| `RATE_LIMIT_LIVE_AI_PER_HOUR` | `20` | Sliding-window limit per IP for cache-missing live Gemini calls |
| `DISABLE_RATE_LIMIT` | `false` | Disable live AI rate limiting (true in offline tests) |

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Service metadata & links |
| `GET` | `/api/v1/health` | Health check (`status`, `ai_configured`, `gemini_model`, `db_status`) |
| `GET` | `/api/v1/samples` | List 3 pre-cached sample CVs for 1-click onboarding |
| `POST` | `/api/v1/astronaut/onboard` | Multipart onboarding via PDF `file` or `sample_id` |
| `GET` | `/api/v1/astronaut/{astronaut_id}` | Fetch persisted Astronaut Pass, Top 3 Missions, Top 3 Crews |
| `POST` | `/api/v1/match/recalculate` | Re-rank with updated `goal`, `hours_per_week`, `primary_role`, or `radar_scores` (0 tokens) |
| `POST` | `/api/v1/crews/{crew_id}/join` | Session-scoped crew join request with updated open seats |
| `POST` | `/api/v1/reviews` | Submit peer review, update Bayesian trust & badge, re-rank crews |
| `GET` | `/api/v1/reviews/{astronaut_id}` | Fetch peer review history and current trust breakdown |
| `GET` | `/api/v1/organizer/fleet-radar` | Zero-LLM organizer fleet scarcity, bottlenecks, and launch-ready ships |

## Quality Gates & Tests

```bash
cd backend
uv run ruff check .
uv run pytest -v
```

## Live Gemini Smoke Test

```bash
cd backend
uv run python scripts/smoke_live_gemini.py /path/to/student_cv.pdf --no-cache
```

## Deployment

- **Docker**:
  ```bash
  cd backend
  docker build -t hustlyspace-backend .
  docker run -p 8000:8000 -e GEMINI_API_KEY=your_key hustlyspace-backend
  ```
- **Render**: Deploy directly using `backend/render.yaml` (health check at `/api/v1/health`).
