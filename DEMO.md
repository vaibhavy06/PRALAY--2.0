# PRALAY Demo Guide

## What works in the demo

- Full React command-center UI (dark navy GIS dashboard, Leaflet maps).
- All `/api/v1` endpoints respond with coherent demo data.
- What-if simulation engine, counterfactual scenarios, cascade graph.
- NetworkX risk-aware evacuation routing over the Uttarakhand pilot graph.
- Grounded AI copilot (template-based, cites telemetry, has disclaimer).
- JWT auth: register/login works against SQLite; `DEMO_MODE=true` also
  permits anonymous read access as a demo analyst.
- ML inference service on :8001 (`ml/app.py`) — optional, standalone.

## Demo walkthrough (5 min)

1. `cd backend && uvicorn app.main:app --port 8000`
2. `cd frontend && npm run dev` → open http://localhost:5173
3. Click **Enter Demo Mode** on the login page (or register a real account).
4. **Command Center**: KPIs, risk breakdown, top alerts, region summary.
5. **Live Risk Map**: region risk points + hazard corridors.
6. **What-If Simulator**: drag rainfall/river/soil sliders → Run Simulation
   → compare baseline vs simulated risk.
7. **Evacuation Planner**: pick routes (risk-weighted vs shortest), inspect
   shelters, download GPX.
8. **AI Copilot** (via API `/assistant/query`): ask "safe evacuation routes
   from Kedarnath?" or "current river discharge?".
9. **System Health**: real `/health`, `/health/db`, `/providers/status`.

## Demo credentials

None required in DEMO_MODE. To demo real auth: register at `/register`,
then sign in. Admin endpoints require a user with role `ADMIN`
(promote via DB or register then update `users.role`).

## Data honesty

Every environmental response carries `data_source: "DEMO"` /
`"SIMULATED"` / `"HISTORICAL"` labels and a disclaimer. The UI shows a
"DEMO DATA" badge. Nothing on screen is a real emergency alert.
