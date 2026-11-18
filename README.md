# PRALAY — Predictive Resilience & Adaptive Life-saving AI

**Predict. Prepare. Protect.**

PRALAY is an AI-assisted disaster-management and emergency-response
decision-support platform focused on the Himalayan river basins of
Uttarakhand, India (pilot regions: Rudraprayag, Kedarnath, Chamoli,
Joshimath, Uttarkashi).

> **Important:** PRALAY is a research/decision-support prototype. All hazard
> outputs are probabilistic estimates. They must **not** replace official
> warnings from NDMA, SDMA, IMD, CWC, or local District Magistrates.

---

## Architecture

```
┌─────────────┐   /api proxy   ┌──────────────────┐   HTTP    ┌──────────────┐
│  Frontend   │ ─────────────► │  Backend (FastAPI)│ ────────► │  ML Service  │
│ React+Vite  │  :5173 / :5174 │  :8000            │  :8001   │ sklearn/FastAPI│
│ Leaflet GIS │                │  SQLite/Postgres  │          │              │
└─────────────┘                └──────────────────┘          └──────────────┘
                                     │
                              docker-compose adds:
                              PostGIS db :5432, Redis :6379,
                              Celery worker + beat
```

### Honest capability statement

| Component | Reality |
|---|---|
| Environmental telemetry (weather, rivers, soil) | **Synthetic DEMO generator** (`demo_provider.py`), clearly labelled `DEMO`/`SIMULATED` in every response. No live CWC/IMD feeds are connected. |
| Risk engine (`/risk`, `/hazards`) | **Deterministic weighted-rule model** ("PRALAY Risk Index v1.0"), documented methodology — not a trained ML model. |
| `ml/` service | Real sklearn ensemble (LogisticRegression + GradientBoosting) **calibrated on synthetic scenarios**; served over HTTP on :8001. The backend risk endpoints do not currently consume it — it is available for experimentation via `/providers/status` and `POST /predict`. |
| AI Copilot (`/assistant/query`) | Grounded **template engine** over the same telemetry — no live LLM call. Responses cite data sources and carry a disclaimer. |
| Evacuation planner (`/evacuation/plan`) | Real **NetworkX risk-weighted Dijkstra** over a curated Uttarakhand road graph (18 nodes / 25 edges). Road network is a static dataset, not live OSM/PostGIS. |
| Auth | Real JWT auth (register/login/refresh). `DEMO_MODE=true` allows anonymous demo access as a read-only analyst. |

See `MODEL_CARD.md`, `DATASETS.md`, and `DEMO.md` for details.

---

## Quick start (local, no Docker)

Prereqs: Python 3.11+, Node 18+.

```bash
# Backend (uses SQLite at backend/pralay.db by default)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (in another terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 (or :5174 if occupied). API docs: http://localhost:8000/api/docs

## Docker Compose (full stack)

```bash
cp .env.example .env   # set JWT_SECRET, DEMO_MODE, etc.
docker compose up --build
```

Services: `db` (PostGIS), `redis`, `backend` (:8000), `ml` (:8001), `worker`, `beat`.

For production: set `ENVIRONMENT=production`, `DEBUG=false`,
`DEMO_MODE=false`, and a unique `JWT_SECRET` (32+ chars) — the backend
refuses to start in production with defaults.

## Testing

```bash
pip install pytest anyio httpx
python -m pytest tests/ -q        # from repo root (pralay/)
cd frontend && npm run build      # TypeScript + Vite production build
cd frontend && npm run lint       # oxlint
```

## API overview (`/api/v1`)

| Endpoint | Purpose |
|---|---|
| `POST /auth/register` `POST /auth/login` `POST /auth/refresh` `GET /auth/me` | JWT auth |
| `GET /dashboard` | Aggregated command-center KPIs |
| `GET /regions` `GET /regions/{code}` | Pilot region metadata + current risk |
| `GET /weather` `GET /weather/{code}` `GET /weather/current` | Demo weather telemetry |
| `GET /rivers` `GET /rivers/{code}` | Demo river-stage telemetry |
| `GET /hazards/flood[/{code}]` `GET /hazards/landslide[/{code}]` | Hazard probabilities + contributing factors |
| `GET /risk` `GET /risk/{code}` `GET /risk/villages` | PRALAY Risk Index |
| `GET /alerts` | Threshold-driven alerts (configurable via `/admin/thresholds`) |
| `POST /simulation` `POST|GET /simulations/run` | What-if scenario engine |
| `GET /simulations/counterfactuals` `GET /cascade/{code}` `GET /simulations/cascade` | Counterfactuals & cascade graph |
| `GET /maps/risk` | GeoJSON risk points (WGS84) |
| `GET|POST /evacuation/plan` | Risk-aware route planner |
| `GET /evacuation/{code}` | Region evacuation summary (demo) |
| `GET /infrastructure/{code}` | Infrastructure vulnerability (demo) |
| `GET /analytics` `GET /analytics/historical/{code}` | Historical disaster archive |
| `GET|POST /assistant/query` | Grounded AI copilot |
| `GET /providers/status` | Live provider/ML-service status |
| `GET /health` `GET /health/db` `GET /health/providers` | Health probes |
| `GET|PUT /admin/users*` `GET|PUT /admin/thresholds` `GET /admin/system` | Admin (role `ADMIN`) |

## Known limitations

- All environmental data is synthetic; no live sensor/API ingestion.
- DB schema (regions, observations, alerts, infrastructure…) exists but the
  API currently computes from the demo provider; only `users`/`audit_logs`
  are persisted.
- Evacuation road graph is a static curated dataset.
- ML service uses synthetic-calibration models; not wired into risk endpoints.
- No rate limiting / token revocation on auth yet.
# PRALAY--2.0
