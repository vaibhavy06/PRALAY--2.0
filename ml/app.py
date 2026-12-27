"""PRALAY ML Inference Service (FastAPI).

Standalone HTTP wrapper around the PRALAY multi-hazard sklearn ensemble
(ml/models/hazard_model.py + ml/preprocessing/features.py).

Endpoints:
  GET  /health                      - liveness probe
  POST /predict                     - inference from an explicit feature dict
  POST /predict/region/{region_code} - inference using built-in pilot-region telemetry

NOTE: The hazard models are calibrated on synthetic Himalayan disaster
scenarios (see ml/training/train.py). Outputs are probabilistic decision-
support estimates, not official forecasts.
"""
from typing import Dict, Any, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from models.hazard_model import hazard_model
from preprocessing.features import extract_features

app = FastAPI(title="PRALAY ML Inference Service", version="1.0.0")

# Minimal pilot-region static parameters needed for feature extraction.
# Mirrors backend/app/services/demo_provider.py PILOT_REGIONS (kept local so
# this service runs standalone inside its own container).
PILOT_REGIONS = {
    "rudraprayag": {"slope_mean": 35.2, "elevation_mean": 895, "river_normal_level": 2.1, "river_danger_level": 4.0, "historical_flood_freq": 0.45},
    "kedarnath": {"slope_mean": 52.1, "elevation_mean": 3584, "river_normal_level": 0.8, "river_danger_level": 2.2, "historical_flood_freq": 0.62},
    "chamoli": {"slope_mean": 41.5, "elevation_mean": 1415, "river_normal_level": 2.8, "river_danger_level": 5.2, "historical_flood_freq": 0.52},
    "joshimath": {"slope_mean": 48.3, "elevation_mean": 1875, "river_normal_level": 1.9, "river_danger_level": 4.1, "historical_flood_freq": 0.41},
    "uttarkashi": {"slope_mean": 38.7, "elevation_mean": 1165, "river_normal_level": 2.4, "river_danger_level": 4.8, "historical_flood_freq": 0.38},
}


class FeatureRequest(BaseModel):
    rainfall_1h: float = 15.0
    rainfall_24h: float = 65.0
    rainfall_72h: float = 120.0
    soil_moisture: float = 60.0
    river_level: float = 3.0
    river_danger: float = 4.0
    slope: float = 35.0
    elevation: float = 1500.0
    fault_index: float = 0.65
    historical_freq: float = 0.4


class RegionRequest(BaseModel):
    rainfall_1h: float
    rainfall_24h: float
    rainfall_72h: float
    soil_moisture: float
    river_level: float


def _infer(raw: Dict[str, Any]) -> Dict[str, Any]:
    vec = extract_features(raw)
    preds = hazard_model.predict_hazard_probabilities(vec)
    flood_p = preds["flood_probability"]
    landslide_p = preds["landslide_probability"]
    composite = round((flood_p * 0.45 + landslide_p * 0.55) * 100, 1)
    level = ("CRITICAL" if composite >= 80 else "HIGH" if composite >= 60
             else "ELEVATED" if composite >= 40 else "MODERATE" if composite >= 20 else "LOW")
    return {
        "composite_risk_score": composite,
        "risk_level": level,
        "flood_probability": flood_p,
        "landslide_probability": landslide_p,
        "flood_contributing_factors": preds["flood_contributing_factors"],
        "landslide_contributing_factors": preds["landslide_contributing_factors"],
        "model_type": preds["model_type"],
        "data_classification": "ML_INFERENCE_SYNTHETIC_CALIBRATION",
        "disclaimer": "Probabilistic decision-support estimate. Not an official forecast.",
    }


@app.get("/health")
def health():
    return {"status": "healthy", "service": "pralay-ml", "model_fitted": hazard_model.is_fitted}


@app.post("/predict")
def predict(req: FeatureRequest):
    return _infer(req.model_dump())


@app.post("/predict/region/{region_code}")
def predict_region(region_code: str, req: RegionRequest):
    code = region_code.lower()
    if code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail=f"Unknown region '{region_code}'. Valid: {list(PILOT_REGIONS)}")
    meta = PILOT_REGIONS[code]
    raw = {
        **req.model_dump(),
        "river_danger": meta["river_danger_level"],
        "slope": meta["slope_mean"],
        "elevation": meta["elevation_mean"],
        "fault_index": 0.75 if code in ("rudraprayag", "kedarnath") else 0.5,
        "historical_freq": meta["historical_flood_freq"],
    }
    out = _infer(raw)
    out["region_code"] = code
    return out
