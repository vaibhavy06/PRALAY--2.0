# PRALAY Model Card

## Models in this repository

### 1. PRALAY Risk Index (production path — rule-based)

- **Type:** Deterministic weighted scoring (not ML).
- **Inputs:** rainfall 1h/24h/72h, river level vs danger, soil moisture,
  elevation, slope, historical frequencies, population.
- **Outputs:** flood probability, landslide probability, composite
  0–100 risk index + level (LOW/MODERATE/ELEVATED/HIGH/CRITICAL).
- **Methodology:** weighted normalized factors, 0.85 rule + 0.15 historical
  blend; cascade multiplier when flood & landslide co-occur.
  See `backend/app/services/demo_provider.py`.
- **Training data:** none — expert-defined weights.
- **Limitations:** synthetic inputs; probabilities are illustrative, not
  calibrated to observed outcomes. Confidence fields are fixed estimates.

### 2. PRALAY Multi-Hazard Ensemble (ml/ service)

- **Type:** sklearn `LogisticRegression` (flood) +
  `GradientBoostingClassifier` (landslide), 9 engineered features
  (rainfall intensities, soil moisture, river stage ratio, slope,
  elevation, fault index, historical frequency).
- **Training:** `ml/training/train.py` — 1000 synthetic samples,
  formula-derived labels; reports ROC-AUC/classification report.
  `hazard_model.py` also self-calibrates on 400 synthetic samples at
  import for the inference service.
- **Explainability:** normalized feature-attribution surrogate (NOT real
  SHAP values).
- **Serving:** FastAPI on :8001 — `GET /health`,
  `POST /predict`, `POST /predict/region/{code}`.
- **Limitations:** trained/evaluated on synthetic data only; not connected
  to backend risk endpoints; "SHAP" claims are surrogates.

### 3. AI Copilot (`backend/app/services/ai_copilot.py`)

- **Type:** keyword-intent template engine grounded in demo telemetry.
- No external LLM is called. Responses include `source_citations`,
  `verified_telemetry`, `data_classification`, and a disclaimer that it is
  decision support, not an official alert.

### 4. Evacuation router (`backend/app/services/evacuation_engine.py`)

- **Type:** NetworkX Dijkstra with edge weight =
  `distance × (1 + hazard_penalty × (1.5·flood + 2.0·landslide))`;
  BLOCKED edges are removed when `avoid_blocked=true`.
- Returns up to 3 corridors (risk-optimized, shortest-distance, aerial for
  Kedarnath) + shelter capacity summary.

## Intended future work

Real IMD/CWC/GIS data ingestion, calibrated models on historical event
archives, persisted predictions in `hazard_predictions`/`risk_scores`
tables, and model-version registration via `model_versions`.
