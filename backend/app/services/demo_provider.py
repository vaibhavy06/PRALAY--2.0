"""PRALAY Demo Data Provider.

Generates geographically and scientifically coherent synthetic data
for the Uttarakhand pilot region. All data is clearly labelled DEMO.
"""
import random
import math
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List, Optional

# Uttarakhand pilot regions with realistic environmental parameters
PILOT_REGIONS = {
    "rudraprayag": {
        "name": "Rudraprayag",
        "elevation_mean": 895,
        "slope_mean": 35.2,
        "population": 236857,
        "river": "Mandakini",
        "river_normal_level": 2.1,
        "river_warning_level": 3.2,
        "river_danger_level": 4.0,
        "historical_flood_freq": 0.45,
        "historical_landslide_freq": 0.38,
        "lat": 30.2846,
        "lon": 78.9820,
    },
    "kedarnath": {
        "name": "Kedarnath",
        "elevation_mean": 3584,
        "slope_mean": 52.1,
        "population": 612,
        "river": "Mandakini (headwaters)",
        "river_normal_level": 0.8,
        "river_warning_level": 1.5,
        "river_danger_level": 2.2,
        "historical_flood_freq": 0.62,
        "historical_landslide_freq": 0.71,
        "lat": 30.7346,
        "lon": 79.0669,
    },
    "chamoli": {
        "name": "Chamoli",
        "elevation_mean": 1415,
        "slope_mean": 41.5,
        "population": 391605,
        "river": "Alaknanda",
        "river_normal_level": 2.8,
        "river_warning_level": 4.0,
        "river_danger_level": 5.2,
        "historical_flood_freq": 0.52,
        "historical_landslide_freq": 0.55,
        "lat": 30.4057,
        "lon": 79.3193,
    },
    "joshimath": {
        "name": "Joshimath",
        "elevation_mean": 1875,
        "slope_mean": 48.3,
        "population": 17000,
        "river": "Alaknanda / Dhauliganga",
        "river_normal_level": 1.9,
        "river_warning_level": 3.0,
        "river_danger_level": 4.1,
        "historical_flood_freq": 0.41,
        "historical_landslide_freq": 0.68,
        "lat": 30.5574,
        "lon": 79.5649,
    },
    "uttarkashi": {
        "name": "Uttarkashi",
        "elevation_mean": 1165,
        "slope_mean": 38.7,
        "population": 329886,
        "river": "Bhagirathi",
        "river_normal_level": 2.4,
        "river_warning_level": 3.6,
        "river_danger_level": 4.8,
        "historical_flood_freq": 0.38,
        "historical_landslide_freq": 0.42,
        "lat": 30.7268,
        "lon": 78.4354,
    },
}


def _seasonal_factor() -> float:
    """Return a seasonal multiplier based on current month in IST (monsoon = higher)."""
    ist = timezone(timedelta(hours=5, minutes=30))
    month = datetime.now(ist).month
    # Monsoon peak: June–September
    seasonal = {
        1: 0.1, 2: 0.1, 3: 0.15, 4: 0.2, 5: 0.35,
        6: 0.75, 7: 1.0, 8: 0.95, 9: 0.70, 10: 0.35,
        11: 0.15, 12: 0.1
    }
    return seasonal.get(month, 0.5)


def _noise(base: float, pct: float = 0.15) -> float:
    """Add Gaussian noise."""
    return base + random.gauss(0, base * pct)


def generate_weather(region_code: str) -> Dict[str, Any]:
    """Generate realistic weather observation for a region."""
    region = PILOT_REGIONS.get(region_code, PILOT_REGIONS["rudraprayag"])
    sf = _seasonal_factor()

    # Elevation-based temperature adjustment
    elevation = region["elevation_mean"]
    base_temp = 28 - (elevation / 1000) * 6.5  # approximate lapse rate

    rainfall_1h = max(0, _noise(sf * 18, 0.5))
    rainfall_3h = rainfall_1h * _noise(2.8, 0.2)
    rainfall_6h = rainfall_3h * _noise(1.9, 0.2)
    rainfall_24h = rainfall_6h * _noise(3.5, 0.25)
    rainfall_72h = rainfall_24h * _noise(2.2, 0.2)

    return {
        "rainfall_1h": round(rainfall_1h, 2),
        "rainfall_3h": round(rainfall_3h, 2),
        "rainfall_6h": round(rainfall_6h, 2),
        "rainfall_24h": round(rainfall_24h, 2),
        "rainfall_72h": round(rainfall_72h, 2),
        "temperature": round(_noise(base_temp, 0.1), 1),
        "humidity": round(min(100, max(30, 60 + sf * 35 + random.gauss(0, 5))), 1),
        "pressure": round(_noise(1013 - elevation * 0.1, 0.005), 1),
        "wind_speed": round(max(0, _noise(sf * 12, 0.4)), 1),
        "wind_direction": round(random.uniform(0, 360), 0),
        "cloud_cover": round(min(100, max(0, sf * 80 + random.gauss(0, 10))), 1),
        "weather_condition": "Heavy Rain" if sf > 0.6 and rainfall_1h > 15 else
                             "Moderate Rain" if rainfall_1h > 5 else
                             "Partly Cloudy" if sf > 0.3 else "Clear",
    }


def generate_river(region_code: str) -> Dict[str, Any]:
    """Generate realistic river observation."""
    region = PILOT_REGIONS.get(region_code, PILOT_REGIONS["rudraprayag"])
    sf = _seasonal_factor()

    normal = region["river_normal_level"]
    warning = region["river_warning_level"]
    danger = region["river_danger_level"]

    # During monsoon, level can exceed warning
    level = _noise(normal + sf * (danger - normal) * 0.75, 0.12)
    level = max(normal * 0.3, min(danger * 1.2, level))

    change_1h = _noise(sf * 0.25, 0.8)  # rising during monsoon

    if change_1h > 0.3:
        trend = "RISING_RAPIDLY"
    elif change_1h > 0.1:
        trend = "RISING"
    elif change_1h < -0.1:
        trend = "FALLING"
    else:
        trend = "STABLE"

    return {
        "river_name": region["river"],
        "water_level": round(level, 2),
        "water_level_change_1h": round(change_1h, 3),
        "flow_rate": round(_noise(level * 120, 0.3), 1),
        "warning_level": warning,
        "danger_level": danger,
        "normal_level": normal,
        "trend": trend,
        "is_above_warning": level >= warning,
        "is_above_danger": level >= danger,
    }


def generate_soil_moisture(region_code: str) -> float:
    """Return estimated soil moisture % (0–100)."""
    sf = _seasonal_factor()
    base = 30 + sf * 50
    return round(max(10, min(100, _noise(base, 0.15))), 1)


def calculate_flood_probability(
    rainfall_1h: float,
    rainfall_24h: float,
    rainfall_72h: float,
    river_level: float,
    river_warning: float,
    river_danger: float,
    soil_moisture: float,
    elevation: float,
    historical_flood_freq: float,
) -> Dict[str, Any]:
    """
    Rule-based + weighted flood probability calculation.
    Returns probability (0–1), risk_level, contributing_factors.
    """
    # Normalize inputs
    r1h = min(1.0, rainfall_1h / 30.0)    # 30mm/hr = critical
    r24h = min(1.0, rainfall_24h / 150.0)  # 150mm/24h = IMD heavy rainfall
    r72h = min(1.0, rainfall_72h / 300.0)
    river_factor = min(1.0, river_level / river_danger)
    soil_factor = soil_moisture / 100.0
    elev_factor = max(0, 1.0 - elevation / 3000.0)  # lower = more flood prone

    weights = {
        "rainfall_intensity": 0.25 * r1h,
        "rainfall_24h": 0.25 * r24h,
        "rainfall_72h": 0.15 * r72h,
        "river_level": 0.20 * river_factor,
        "soil_saturation": 0.10 * soil_factor,
        "low_elevation": 0.05 * elev_factor,
    }

    raw_prob = sum(weights.values())
    # Add historical frequency influence
    prob = raw_prob * 0.85 + historical_flood_freq * 0.15
    prob = min(1.0, max(0.0, prob))

    risk_level = (
        "CRITICAL" if prob >= 0.81 else
        "HIGH" if prob >= 0.61 else
        "ELEVATED" if prob >= 0.41 else
        "MODERATE" if prob >= 0.21 else
        "LOW"
    )

    factors = [
        {"factor": "Hourly Rainfall Intensity", "contribution": round(weights["rainfall_intensity"] / max(raw_prob, 0.001), 3), "value": f"{rainfall_1h:.1f} mm/hr"},
        {"factor": "24h Cumulative Rainfall", "contribution": round(weights["rainfall_24h"] / max(raw_prob, 0.001), 3), "value": f"{rainfall_24h:.1f} mm"},
        {"factor": "River Level vs Danger", "contribution": round(weights["river_level"] / max(raw_prob, 0.001), 3), "value": f"{river_level:.2f}m / {river_danger:.1f}m"},
        {"factor": "Soil Saturation", "contribution": round(weights["soil_saturation"] / max(raw_prob, 0.001), 3), "value": f"{soil_moisture:.0f}%"},
        {"factor": "72h Cumulative Rainfall", "contribution": round(weights["rainfall_72h"] / max(raw_prob, 0.001), 3), "value": f"{rainfall_72h:.1f} mm"},
    ]
    factors.sort(key=lambda x: x["contribution"], reverse=True)

    return {
        "probability": round(prob, 3),
        "risk_level": risk_level,
        "confidence": 0.75,
        "contributing_factors": factors,
        "model_name": "PRALAY-FloodNet-v1 (Rule-Based Weighted)",
        "model_version": "1.0.0",
    }


def calculate_landslide_probability(
    rainfall_1h: float,
    rainfall_24h: float,
    soil_moisture: float,
    slope: float,
    elevation: float,
    historical_landslide_freq: float,
) -> Dict[str, Any]:
    """
    Rule-based landslide probability calculation.
    """
    r1h = min(1.0, rainfall_1h / 25.0)
    r24h = min(1.0, rainfall_24h / 120.0)
    soil_factor = soil_moisture / 100.0
    slope_factor = min(1.0, slope / 60.0)  # 60° = critical
    elev_factor = min(1.0, elevation / 4000.0)  # higher = more landslide prone in Himalayas

    weights = {
        "rainfall_intensity": 0.25 * r1h,
        "rainfall_24h": 0.20 * r24h,
        "soil_saturation": 0.20 * soil_factor,
        "steep_slope": 0.25 * slope_factor,
        "elevation": 0.10 * elev_factor,
    }

    raw_prob = sum(weights.values())
    prob = raw_prob * 0.85 + historical_landslide_freq * 0.15
    prob = min(1.0, max(0.0, prob))

    risk_level = (
        "CRITICAL" if prob >= 0.81 else
        "HIGH" if prob >= 0.61 else
        "ELEVATED" if prob >= 0.41 else
        "MODERATE" if prob >= 0.21 else
        "LOW"
    )

    factors = [
        {"factor": "Steep Terrain Slope", "contribution": round(weights["steep_slope"] / max(raw_prob, 0.001), 3), "value": f"{slope:.1f}°"},
        {"factor": "Hourly Rainfall Intensity", "contribution": round(weights["rainfall_intensity"] / max(raw_prob, 0.001), 3), "value": f"{rainfall_1h:.1f} mm/hr"},
        {"factor": "Soil Saturation Level", "contribution": round(weights["soil_saturation"] / max(raw_prob, 0.001), 3), "value": f"{soil_moisture:.0f}%"},
        {"factor": "24h Cumulative Rainfall", "contribution": round(weights["rainfall_24h"] / max(raw_prob, 0.001), 3), "value": f"{rainfall_24h:.1f} mm"},
        {"factor": "High Elevation Terrain", "contribution": round(weights["elevation"] / max(raw_prob, 0.001), 3), "value": f"{elevation:.0f}m ASL"},
    ]
    factors.sort(key=lambda x: x["contribution"], reverse=True)

    return {
        "probability": round(prob, 3),
        "risk_level": risk_level,
        "confidence": 0.70,
        "contributing_factors": factors,
        "model_name": "PRALAY-SlideRisk-v1 (Rule-Based Weighted)",
        "model_version": "1.0.0",
    }


def calculate_pralay_risk_index(
    flood_prob: float,
    landslide_prob: float,
    rainfall_24h: float,
    river_level_ratio: float,  # current / danger
    population: int,
    elevation: float,
) -> Dict[str, Any]:
    """
    Unified PRALAY Risk Index (0–100).
    Risk = f(Hazard, Exposure, Vulnerability, Cascade)
    This is PRALAY's proprietary risk methodology — clearly labeled as such.
    """
    flood_score = flood_prob * 100
    landslide_score = landslide_prob * 100
    rainfall_score = min(100, (rainfall_24h / 150.0) * 100)
    river_score = min(100, max(0.0, river_level_ratio * 100))

    # Population exposure (log-normalised to large Himalayan populations)
    exposure = min(100, math.log1p(population) / math.log1p(500000) * 100)

    # Infrastructure vulnerability proxy (elevation-based for Himalayas)
    infra_vuln = min(100, (elevation / 4000.0) * 80 + 20)

    # Weighted combination — PRALAY Risk Index Methodology v1
    weights = {
        "flood": 0.25,
        "landslide": 0.20,
        "rainfall": 0.20,
        "river": 0.15,
        "exposure": 0.12,
        "infrastructure": 0.08,
    }

    overall = (
        weights["flood"] * flood_score +
        weights["landslide"] * landslide_score +
        weights["rainfall"] * rainfall_score +
        weights["river"] * river_score +
        weights["exposure"] * exposure +
        weights["infrastructure"] * infra_vuln
    )

    # Cascade factor: if both flood and landslide are high, amplify
    cascade_factor = 1.0
    if flood_prob > 0.6 and landslide_prob > 0.5:
        cascade_factor = 1.15
    elif flood_prob > 0.4 and landslide_prob > 0.3:
        cascade_factor = 1.07

    overall = min(100, overall * cascade_factor)

    risk_level = (
        "CRITICAL" if overall >= 81 else
        "HIGH" if overall >= 61 else
        "ELEVATED" if overall >= 41 else
        "MODERATE" if overall >= 21 else
        "LOW"
    )

    return {
        "overall_score": round(overall, 1),
        "risk_level": risk_level,
        "flood_score": round(flood_score, 1),
        "landslide_score": round(landslide_score, 1),
        "rainfall_score": round(rainfall_score, 1),
        "river_score": round(river_score, 1),
        "infrastructure_score": round(infra_vuln, 1),
        "exposure_score": round(exposure, 1),
        "cascade_factor": round(cascade_factor, 2),
        "population_at_risk": int(population * flood_prob * 0.35),
    }


def generate_full_region_data(region_code: str) -> Dict[str, Any]:
    """Generate complete demo data package for a region."""
    region_meta = PILOT_REGIONS.get(region_code, PILOT_REGIONS["rudraprayag"])
    weather = generate_weather(region_code)
    river = generate_river(region_code)
    soil_moisture = generate_soil_moisture(region_code)

    flood = calculate_flood_probability(
        rainfall_1h=weather["rainfall_1h"],
        rainfall_24h=weather["rainfall_24h"],
        rainfall_72h=weather["rainfall_72h"],
        river_level=river["water_level"],
        river_warning=river["warning_level"],
        river_danger=river["danger_level"],
        soil_moisture=soil_moisture,
        elevation=region_meta["elevation_mean"],
        historical_flood_freq=region_meta["historical_flood_freq"],
    )

    landslide = calculate_landslide_probability(
        rainfall_1h=weather["rainfall_1h"],
        rainfall_24h=weather["rainfall_24h"],
        soil_moisture=soil_moisture,
        slope=region_meta["slope_mean"],
        elevation=region_meta["elevation_mean"],
        historical_landslide_freq=region_meta["historical_landslide_freq"],
    )

    risk_index = calculate_pralay_risk_index(
        flood_prob=flood["probability"],
        landslide_prob=landslide["probability"],
        rainfall_24h=weather["rainfall_24h"],
        river_level_ratio=river["water_level"] / river["danger_level"],
        population=region_meta["population"],
        elevation=region_meta["elevation_mean"],
    )

    return {
        "region_code": region_code,
        "region_meta": region_meta,
        "weather": weather,
        "river": river,
        "soil_moisture": soil_moisture,
        "flood_prediction": flood,
        "landslide_prediction": landslide,
        "risk_index": risk_index,
        "data_source": "DEMO",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "DEMO / SIMULATED DATA — This data is synthetically generated for demonstration purposes and does not represent real-time conditions.",
    }
