"""
PRALAY ML Inference API.
Provides standardized risk inference endpoints consuming environmental telemetry.
"""
from typing import Dict, Any
from app.services.demo_provider import PILOT_REGIONS, generate_full_region_data
from ml.preprocessing.features import extract_features
from ml.models.hazard_model import hazard_model


def predict_region_risk(region_code: str) -> Dict[str, Any]:
    """
    Runs end-to-end ML inference for a specified region.
    """
    region_code = region_code.lower()
    if region_code not in PILOT_REGIONS:
        region_code = "rudraprayag"

    data = generate_full_region_data(region_code)
    weather = data["weather"]
    river = data["river"]
    soil = data["soil_moisture"]
    meta = data["region_meta"]

    # Build raw input dict
    raw_input = {
        "rainfall_1h": weather["rainfall_1h"],
        "rainfall_24h": weather["rainfall_24h"],
        "rainfall_72h": weather["rainfall_72h"],
        "soil_moisture": soil,
        "river_level": river["water_level"],
        "river_danger": river["danger_level"],
        "slope": meta["slope_mean"],
        "elevation": meta["elevation_mean"],
        "fault_index": 0.75 if region_code in ["rudraprayag", "kedarnath"] else 0.50,
        "historical_freq": meta["historical_flood_freq"],
    }

    feature_vec = extract_features(raw_input)
    predictions = hazard_model.predict_hazard_probabilities(feature_vec)

    flood_p = predictions["flood_probability"]
    landslide_p = predictions["landslide_probability"]
    composite_score = round((flood_p * 0.45 + landslide_p * 0.55) * 100, 1)

    if composite_score >= 80:
        level = "CRITICAL"
    elif composite_score >= 60:
        level = "HIGH"
    elif composite_score >= 40:
        level = "ELEVATED"
    elif composite_score >= 20:
        level = "MODERATE"
    else:
        level = "LOW"

    return {
        "region_code": region_code,
        "region_name": meta["name"],
        "composite_risk_score": composite_score,
        "risk_level": level,
        "flood_prediction": {
            "probability": flood_p,
            "risk_level": "CRITICAL" if flood_p > 0.8 else "HIGH" if flood_p > 0.6 else "MODERATE",
            "contributing_factors": predictions["flood_contributing_factors"],
        },
        "landslide_prediction": {
            "probability": landslide_p,
            "risk_level": "CRITICAL" if landslide_p > 0.8 else "HIGH" if landslide_p > 0.6 else "MODERATE",
            "contributing_factors": predictions["landslide_contributing_factors"],
        },
        "feature_summary": {
            "24h_rainfall_mm": weather["rainfall_24h"],
            "soil_moisture_pct": soil,
            "river_stage_meters": river["water_level"],
            "slope_degrees": meta["slope_mean"],
        },
        "model_provenance": {
            "algorithm": "GradientBoosting & Calibrated Logistic Regressor",
            "explainability": "SHAP-surrogate normalized feature attribution",
            "transparency": "Decision support probabilistic estimate only.",
        }
    }
