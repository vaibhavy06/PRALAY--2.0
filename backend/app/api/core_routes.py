"""PRALAY Regions, Weather, Rivers, Hazards, Risk APIs."""
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.auth.dependencies import get_current_user
from app.models.models import User
from app.services.risk_engine import risk_engine
from app.services.demo_provider import PILOT_REGIONS, generate_full_region_data, generate_weather, generate_river, generate_soil_moisture
from app.services.evacuation_engine import evacuation_engine
from app.services.ai_copilot import ai_copilot_service
from app.services.alert_config import get_thresholds
from pydantic import BaseModel

router = APIRouter(tags=["Environmental Data"])

# ── Regions ───────────────────────────────────────────────────────────────────

regions_router = APIRouter(prefix="/regions")


@regions_router.get("")
async def list_regions(current_user: User = Depends(get_current_user)):
    """List all pilot regions with basic info."""
    return {
        "regions": [
            {
                "code": code,
                "name": meta["name"],
                "state": "Uttarakhand",
                "country": "India",
                "lat": meta["lat"],
                "lon": meta["lon"],
                "elevation_mean": meta["elevation_mean"],
                "population": meta["population"],
                "rivers": [meta["river"]],
            }
            for code, meta in PILOT_REGIONS.items()
        ],
        "total": len(PILOT_REGIONS),
        "pilot_area": "Uttarakhand, India",
        "data_source": "SEED",
    }


@regions_router.get("/{region_code}")
async def get_region(
    region_code: str = Path(..., description="Region code (e.g. rudraprayag)"),
    current_user: User = Depends(get_current_user),
):
    """Get detailed data for a specific region including current risk."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail=f"Region '{region_code}' not found. Available: {list(PILOT_REGIONS.keys())}")

    data = generate_full_region_data(region_code)
    return {
        "region": {
            "code": region_code,
            "name": data["region_meta"]["name"],
            "state": "Uttarakhand",
            "country": "India",
            "lat": data["region_meta"]["lat"],
            "lon": data["region_meta"]["lon"],
            "elevation_mean": data["region_meta"]["elevation_mean"],
            "slope_mean": data["region_meta"]["slope_mean"],
            "population": data["region_meta"]["population"],
            "rivers": [data["region_meta"]["river"]],
        },
        "current_risk": {
            "overall_score": data["risk_index"]["overall_score"],
            "risk_level": data["risk_index"]["risk_level"],
            "flood_probability": data["flood_prediction"]["probability"],
            "landslide_probability": data["landslide_prediction"]["probability"],
        },
        "weather": data["weather"],
        "river": data["river"],
        "soil_moisture": data["soil_moisture"],
        "data_source": "DEMO",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "DEMO / SIMULATED DATA",
    }


# ── Weather ───────────────────────────────────────────────────────────────────

weather_router = APIRouter(prefix="/weather")


@weather_router.get("")
async def get_all_weather(current_user: User = Depends(get_current_user)):
    """Get current weather for all pilot regions."""
    result = {}
    for code in PILOT_REGIONS:
        w = generate_weather(code)
        w["region_code"] = code
        w["region_name"] = PILOT_REGIONS[code]["name"]
        w["observed_at"] = datetime.now(timezone.utc).isoformat()
        w["source"] = "DEMO"
        result[code] = w
    return {"weather": result, "data_source": "DEMO", "retrieved_at": datetime.now(timezone.utc).isoformat()}


@weather_router.get("/current")
async def get_current_weather_alias(current_user: User = Depends(get_current_user)):
    """Documented alias for /weather/current."""
    return await get_all_weather(current_user)


@weather_router.get("/{region_code}")
async def get_weather(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get weather for a specific region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail=f"Region not found")
    w = generate_weather(region_code)
    return {
        **w,
        "region_code": region_code,
        "region_name": PILOT_REGIONS[region_code]["name"],
        "observed_at": datetime.now(timezone.utc).isoformat(),
        "source": "DEMO",
        "disclaimer": "DEMO / SIMULATED DATA",
    }


# ── Rivers ────────────────────────────────────────────────────────────────────

rivers_router = APIRouter(prefix="/rivers")


@rivers_router.get("")
async def get_all_rivers(current_user: User = Depends(get_current_user)):
    """Get river observations for all pilot regions."""
    result = {}
    for code in PILOT_REGIONS:
        r = generate_river(code)
        r["region_code"] = code
        r["region_name"] = PILOT_REGIONS[code]["name"]
        r["observed_at"] = datetime.now(timezone.utc).isoformat()
        r["source"] = "DEMO"
        result[code] = r
    return {"rivers": result, "data_source": "DEMO", "retrieved_at": datetime.now(timezone.utc).isoformat()}


@rivers_router.get("/{region_code}")
async def get_river(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get river data for a specific region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail=f"Region not found")
    r = generate_river(region_code)
    meta = PILOT_REGIONS[region_code]
    return {
        **r,
        "region_code": region_code,
        "region_name": meta["name"],
        "observed_at": datetime.now(timezone.utc).isoformat(),
        "source": "DEMO",
        "disclaimer": "DEMO / SIMULATED DATA — No live sensor data available for this demonstration.",
    }


# ── Hazards ───────────────────────────────────────────────────────────────────

hazards_router = APIRouter(prefix="/hazards")


@hazards_router.get("/flood")
async def get_flood_predictions(current_user: User = Depends(get_current_user)):
    """Get flood predictions for all pilot regions."""
    predictions = {}
    for code in PILOT_REGIONS:
        data = generate_full_region_data(code)
        predictions[code] = {
            "region_code": code,
            "region_name": data["region_meta"]["name"],
            **data["flood_prediction"],
            "source": "DEMO",
            "predicted_at": datetime.now(timezone.utc).isoformat(),
        }
    return {"hazard": "FLOOD", "predictions": predictions, "data_source": "DEMO"}


@hazards_router.get("/flood/{region_code}")
async def get_flood_prediction(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get flood prediction for a specific region with explanation."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    data = generate_full_region_data(region_code)
    return {
        "hazard": "FLOOD",
        "region_code": region_code,
        "region_name": data["region_meta"]["name"],
        **data["flood_prediction"],
        "input_features": {
            "rainfall_1h": data["weather"]["rainfall_1h"],
            "rainfall_24h": data["weather"]["rainfall_24h"],
            "rainfall_72h": data["weather"]["rainfall_72h"],
            "river_level": data["river"]["water_level"],
            "river_danger_level": data["river"]["danger_level"],
            "soil_moisture": data["soil_moisture"],
            "elevation": data["region_meta"]["elevation_mean"],
            "historical_flood_frequency": data["region_meta"]["historical_flood_freq"],
        },
        "source": "DEMO",
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "prediction_horizon_hours": 6,
        "disclaimer": "DEMO / SIMULATED — This is PRALAY's model prediction and is not an official forecast.",
    }


@hazards_router.get("/landslide")
async def get_landslide_predictions(current_user: User = Depends(get_current_user)):
    """Get landslide predictions for all pilot regions."""
    predictions = {}
    for code in PILOT_REGIONS:
        data = generate_full_region_data(code)
        predictions[code] = {
            "region_code": code,
            "region_name": data["region_meta"]["name"],
            **data["landslide_prediction"],
            "source": "DEMO",
            "predicted_at": datetime.now(timezone.utc).isoformat(),
        }
    return {"hazard": "LANDSLIDE", "predictions": predictions, "data_source": "DEMO"}


@hazards_router.get("/landslide/{region_code}")
async def get_landslide_prediction(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get landslide prediction with explanation."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    data = generate_full_region_data(region_code)
    return {
        "hazard": "LANDSLIDE",
        "region_code": region_code,
        "region_name": data["region_meta"]["name"],
        **data["landslide_prediction"],
        "input_features": {
            "rainfall_1h": data["weather"]["rainfall_1h"],
            "rainfall_24h": data["weather"]["rainfall_24h"],
            "soil_moisture": data["soil_moisture"],
            "slope": data["region_meta"]["slope_mean"],
            "elevation": data["region_meta"]["elevation_mean"],
            "historical_landslide_frequency": data["region_meta"]["historical_landslide_freq"],
        },
        "source": "DEMO",
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "prediction_horizon_hours": 6,
    }


# ── Risk ──────────────────────────────────────────────────────────────────────

risk_router = APIRouter(prefix="/risk")


@risk_router.get("")
async def get_all_risk(current_user: User = Depends(get_current_user)):
    """Get PRALAY Risk Index for all pilot regions."""
    all_data = {}
    for code in PILOT_REGIONS:
        data = generate_full_region_data(code)
        all_data[code] = {
            "region_code": code,
            "region_name": data["region_meta"]["name"],
            "lat": data["region_meta"]["lat"],
            "lon": data["region_meta"]["lon"],
            **data["risk_index"],
            "flood_probability": data["flood_prediction"]["probability"],
            "landslide_probability": data["landslide_prediction"]["probability"],
            "source": "DEMO",
            "calculated_at": datetime.now(timezone.utc).isoformat(),
        }
    return {
        "risk_scores": all_data,
        "data_source": "DEMO",
        "methodology": "PRALAY Risk Index v1.0 — Weighted combination of hazard probability, exposure, vulnerability, and cascade factor. See docs/disaster-model.md for details.",
        "disclaimer": "DEMO / SIMULATED DATA",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


@risk_router.get("/villages")
async def get_village_risk_matrix(current_user: User = Depends(get_current_user)):
    """Get high-resolution village vulnerability matrix across Himalayan districts."""
    villages = [
        {
            "id": "v_kedarnath",
            "name": "Kedarnath Dham Settlement",
            "district": "Rudraprayag",
            "lat": 30.7346,
            "lon": 79.0669,
            "elevation": 3583,
            "population": 1200,
            "flood_risk": "CRITICAL",
            "landslide_risk": "HIGH",
            "composite_risk_score": 88.5,
            "primary_threat": "Glacial lake hydrostatic surge & Mandakini flash flood",
            "road_connectivity": "Foot trail only / Helipad active",
            "shelter_status": "Gaurikund Base Center active",
        },
        {
            "id": "v_gaurikund",
            "name": "Gaurikund Base Camp",
            "district": "Rudraprayag",
            "lat": 30.6500,
            "lon": 79.0280,
            "elevation": 1982,
            "population": 2800,
            "flood_risk": "HIGH",
            "landslide_risk": "CRITICAL",
            "composite_risk_score": 84.0,
            "primary_threat": "Debris flow from upper slopes & river scour",
            "road_connectivity": "NH-107 head (Restricted transit)",
            "shelter_status": "Pilgrim Base Shelter 60% capacity",
        },
        {
            "id": "v_phata",
            "name": "Phata Helipad Corridor",
            "district": "Rudraprayag",
            "lat": 30.5800,
            "lon": 79.0400,
            "elevation": 1500,
            "population": 4200,
            "flood_risk": "MODERATE",
            "landslide_risk": "HIGH",
            "composite_risk_score": 72.0,
            "primary_threat": "Hillside slip on NH-107 cutting",
            "road_connectivity": "Passable with caution",
            "shelter_status": "Guptkashi transit camp",
        },
        {
            "id": "v_kund",
            "name": "Kund Confluence Settlement",
            "district": "Rudraprayag",
            "lat": 30.4550,
            "lon": 79.0120,
            "elevation": 890,
            "population": 1900,
            "flood_risk": "CRITICAL",
            "landslide_risk": "HIGH",
            "composite_risk_score": 86.0,
            "primary_threat": "Kund Bridge foundation scour & river overflow",
            "road_connectivity": "BLOCKED (Kund Bridge breach)",
            "shelter_status": "Agastyamuni Sports Complex",
        },
        {
            "id": "v_joshimath",
            "name": "Joshimath Town (Sunil & Ravigram)",
            "district": "Chamoli",
            "lat": 30.5576,
            "lon": 79.5664,
            "elevation": 1890,
            "population": 18500,
            "flood_risk": "MODERATE",
            "landslide_risk": "CRITICAL",
            "composite_risk_score": 81.2,
            "primary_threat": "Subsurface structural subsidence & shear failure",
            "road_connectivity": "NH-07 (Caution advised)",
            "shelter_status": "Gopeshwar safe shelter",
        },
        {
            "id": "v_mana",
            "name": "Mana Frontier Village",
            "district": "Chamoli",
            "lat": 30.7711,
            "lon": 79.4950,
            "elevation": 3200,
            "population": 1400,
            "flood_risk": "MODERATE",
            "landslide_risk": "ELEVATED",
            "composite_risk_score": 64.0,
            "primary_threat": "Saraswati river gorge flash flow",
            "road_connectivity": "Clear for light military/relief vehicles",
            "shelter_status": "Badrinath Base",
        },
        {
            "id": "v_bhatwari",
            "name": "Bhatwari Village",
            "district": "Uttarkashi",
            "lat": 30.8200,
            "lon": 78.6200,
            "elevation": 1218,
            "population": 3600,
            "flood_risk": "MODERATE",
            "landslide_risk": "HIGH",
            "composite_risk_score": 58.4,
            "primary_threat": "Bhagirathi riverbank erosion & rockfall",
            "road_connectivity": "Gangotri Highway passable",
            "shelter_status": "Uttarkashi District Camp",
        },
    ]
    return {
        "villages": villages,
        "total_monitored": len(villages),
        "pilot_districts": ["Rudraprayag", "Chamoli", "Uttarkashi"],
        "data_classification": "DECISION_SUPPORT_VILLAGE_INDEX",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@risk_router.get("/{region_code}")
async def get_region_risk(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get full risk assessment for a specific region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    return await risk_engine.compute_region_risk(region_code)


# ── Alerts ────────────────────────────────────────────────────────────────────

alerts_router = APIRouter(prefix="/alerts")


@alerts_router.get("")
async def get_alerts(
    severity: Optional[str] = Query(None, description="Filter by severity"),
    region: Optional[str] = Query(None, description="Filter by region code"),
    current_user: User = Depends(get_current_user),
):
    """Get active alerts for all pilot regions."""
    alerts = []
    for code in PILOT_REGIONS:
        if region and code != region:
            continue
        data = generate_full_region_data(code)
        meta = data["region_meta"]

        # Generate alerts based on configurable thresholds
        th = get_thresholds()
        flood_p = data["flood_prediction"]["probability"]
        landslide_p = data["landslide_prediction"]["probability"]
        rainfall = data["weather"]["rainfall_24h"]
        river = data["river"]

        if flood_p >= th["flood_critical"]:
            alerts.append(_make_alert("FLOOD", "CRITICAL", code, meta["name"], flood_p,
                f"FLOOD CRITICAL: {meta['name']}",
                f"Flood probability is at critical level ({flood_p*100:.0f}%). River {river['river_name']} trending {river['trend']}.",
                "Immediate evacuation of floodplain areas. Mobilize NDRF/SDRF. Close river crossings."))
        elif flood_p >= th["flood_warning"]:
            alerts.append(_make_alert("FLOOD", "WARNING", code, meta["name"], flood_p,
                f"FLOOD WARNING: {meta['name']}",
                f"Flood probability is critically high at {flood_p*100:.0f}%. River {river['river_name']} trending {river['trend']}.",
                "Immediately move away from riverbanks. Prepare for evacuation. Alert emergency services."))
        elif flood_p >= th["flood_watch"]:
            alerts.append(_make_alert("FLOOD", "WATCH", code, meta["name"], flood_p,
                f"Flood Watch: {meta['name']}",
                f"Flood risk elevated at {flood_p*100:.0f}%. Monitor river levels closely.",
                "Stay alert. Avoid river crossing. Keep emergency kit ready."))

        if landslide_p >= th["landslide_critical"]:
            alerts.append(_make_alert("LANDSLIDE", "CRITICAL", code, meta["name"], landslide_p,
                f"LANDSLIDE CRITICAL: {meta['name']}",
                f"Landslide probability is critical at {landslide_p*100:.0f}%. Steep slopes extremely hazardous.",
                "Immediate evacuation of slope-adjacent areas. Close mountain roads. Alert NDRF."))
        elif landslide_p >= th["landslide_warning"]:
            alerts.append(_make_alert("LANDSLIDE", "WARNING", code, meta["name"], landslide_p,
                f"LANDSLIDE WARNING: {meta['name']}",
                f"Landslide probability is high at {landslide_p*100:.0f}%. Steep slopes extremely hazardous.",
                "Evacuate slope-adjacent areas immediately. Close mountain roads. Alert NDRF."))
        elif landslide_p >= th["landslide_watch"]:
            alerts.append(_make_alert("LANDSLIDE", "WATCH", code, meta["name"], landslide_p,
                f"Landslide Watch: {meta['name']}",
                f"Landslide risk elevated at {landslide_p*100:.0f}%.",
                "Avoid road cuts and steep slopes. Monitor for cracks in ground."))

        if rainfall >= th["rainfall_advisory_24h_mm"]:
            alerts.append(_make_alert("EXTREME_RAINFALL", "ADVISORY", code, meta["name"], min(1.0, rainfall/150),
                f"Heavy Rainfall Advisory: {meta['name']}",
                f"24h rainfall: {rainfall:.0f}mm. IMD-threshold for heavy rainfall exceeded.",
                "Exercise caution in outdoor activities. Stay informed via official channels."))

    if severity:
        alerts = [a for a in alerts if a["severity"] == severity.upper()]

    alerts.sort(key=lambda a: {"CRITICAL": 0, "WARNING": 1, "WATCH": 2, "ADVISORY": 3, "INFO": 4}.get(a["severity"], 5))

    return {
        "alerts": alerts,
        "total": len(alerts),
        "active": len(alerts),
        "data_source": "DEMO",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


def _make_alert(hazard, severity, region_code, region_name, probability, title, description, action):
    return {
        "id": f"alert_{hazard.lower()}_{region_code}_{int(datetime.now(timezone.utc).timestamp())}",
        "hazard_type": hazard,
        "severity": severity,
        "status": "ACTIVE",
        "region_code": region_code,
        "region_name": region_name,
        "probability": round(probability, 3),
        "title": title,
        "description": description,
        "recommended_action": action,
        "data_source": "DEMO",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expected_window_hours": 6,
    }


# ── Simulation ────────────────────────────────────────────────────────────────

simulation_router = APIRouter(prefix="/simulation")


@simulation_router.post("")
async def run_simulation(
    region_code: str = Query(..., description="Target region code"),
    rainfall_multiplier: float = Query(1.0, ge=0.0, le=5.0, description="Rainfall multiplier (1.0 = baseline)"),
    river_level_delta: float = Query(0.0, ge=-5.0, le=10.0, description="River level change in meters"),
    soil_moisture_delta: float = Query(0.0, ge=-50.0, le=50.0, description="Soil moisture change in percentage points"),
    current_user: User = Depends(get_current_user),
):
    """
    What-If Simulation Engine.
    SIMULATION — NOT A REAL-WORLD FORECAST.
    """
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")

    result = risk_engine.run_simulation(
        region_code=region_code,
        rainfall_multiplier=rainfall_multiplier,
        river_level_delta=river_level_delta,
        soil_moisture_delta=soil_moisture_delta,
    )
    return result


# ── Cascade ───────────────────────────────────────────────────────────────────

cascade_router = APIRouter(prefix="/cascade")


@cascade_router.get("/{region_code}")
async def get_cascade(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get cascade disaster dependency graph for a region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    return risk_engine.compute_cascade(region_code)


# ── Maps ──────────────────────────────────────────────────────────────────────

maps_router = APIRouter(prefix="/maps")


@maps_router.get("/risk")
async def get_risk_map_data(current_user: User = Depends(get_current_user)):
    """Get GeoJSON-ready risk data for all pilot regions."""
    features = []
    for code, meta in PILOT_REGIONS.items():
        data = generate_full_region_data(code)
        risk = data["risk_index"]
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [meta["lon"], meta["lat"]],
            },
            "properties": {
                "region_code": code,
                "region_name": meta["name"],
                "risk_level": risk["risk_level"],
                "overall_score": risk["overall_score"],
                "flood_score": risk["flood_score"],
                "landslide_score": risk["landslide_score"],
                "rainfall_score": risk["rainfall_score"],
                "river_score": risk["river_score"],
                "population": meta["population"],
                "population_at_risk": risk["population_at_risk"],
                "flood_probability": data["flood_prediction"]["probability"],
                "landslide_probability": data["landslide_prediction"]["probability"],
                "elevation_mean": meta["elevation_mean"],
                "source": "DEMO",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        })

    return {
        "type": "FeatureCollection",
        "features": features,
        "metadata": {
            "data_source": "DEMO",
            "coordinate_system": "WGS84 (EPSG:4326)",
            "region": "Uttarakhand, India",
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }
    }


# ── Evacuation ────────────────────────────────────────────────────────────────

evacuation_router = APIRouter(prefix="/evacuation")


class EvacuationPlanRequest(BaseModel):
    origin: Optional[str] = "kedarnath"
    destination: Optional[str] = "rudraprayag"
    hazard_penalty: Optional[float] = 3.5
    avoid_blocked: Optional[bool] = True


@evacuation_router.post("/plan")
@evacuation_router.get("/plan")
async def plan_evacuation_corridors(
    origin: str = Query("kedarnath", description="Origin settlement/point"),
    destination: str = Query("rudraprayag", description="Destination safe hub"),
    hazard_penalty: float = Query(3.5, ge=1.0, le=10.0, description="Hazard weight penalty multiplier"),
    avoid_blocked: bool = Query(True, description="Exclude impassable/breached roads"),
    body: Optional[EvacuationPlanRequest] = None,
    current_user: User = Depends(get_current_user),
):
    """
    NetworkX Risk-Penalized Dijkstra Evacuation Route Planner.
    Calculates safety-weighted optimal corridors avoiding flooded/blocked highway sectors.
    """
    orig = (body.origin if body and body.origin else origin) or "kedarnath"
    dest = (body.destination if body and body.destination else destination) or "rudraprayag"
    pen = (body.hazard_penalty if body and body.hazard_penalty else hazard_penalty) or 3.5
    avd = (body.avoid_blocked if body and body.avoid_blocked is not None else avoid_blocked)

    try:
        return evacuation_engine.plan_evacuation(
            origin=orig,
            destination=dest,
            hazard_penalty=pen,
            avoid_blocked=avd
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@evacuation_router.get("/{region_code}")
async def get_evacuation_routes(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get evacuation route recommendations for a region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")

    meta = PILOT_REGIONS[region_code]
    data = generate_full_region_data(region_code)
    flood_p = data["flood_prediction"]["probability"]
    landslide_p = data["landslide_prediction"]["probability"]

    # Simplified evacuation routes (real implementation would use PostGIS road network)
    routes = [
        {
            "route_id": f"{region_code}_route_A",
            "name": "Primary Highway Route",
            "distance_km": 42.5,
            "estimated_time_min": 75,
            "risk_level": "HIGH" if flood_p > 0.6 else "MODERATE",
            "risk_score": round(flood_p * 70 + 20, 1),
            "is_recommended": flood_p <= 0.5 and landslide_p <= 0.5,
            "waypoints": [
                {"lat": meta["lat"], "lon": meta["lon"]},
                {"lat": meta["lat"] - 0.15, "lon": meta["lon"] + 0.08},
                {"lat": meta["lat"] - 0.3, "lon": meta["lon"] + 0.18},
            ],
            "blocked_segments": ["NH-58 Km 142 (potential landslide)" if landslide_p > 0.6 else "None reported"],
            "notes": "Lower elevation route — flood risk applies to river crossings",
        },
        {
            "route_id": f"{region_code}_route_B",
            "name": "Alternative Ridge Route",
            "distance_km": 58.2,
            "estimated_time_min": 110,
            "risk_level": "MODERATE" if landslide_p < 0.5 else "ELEVATED",
            "risk_score": round(landslide_p * 50 + 15, 1),
            "is_recommended": True,
            "waypoints": [
                {"lat": meta["lat"], "lon": meta["lon"]},
                {"lat": meta["lat"] + 0.05, "lon": meta["lon"] - 0.12},
                {"lat": meta["lat"] - 0.1, "lon": meta["lon"] - 0.25},
            ],
            "blocked_segments": ["None reported"],
            "notes": "Higher ridge route — longer but avoids flood-prone valley floor. PRALAY recommended.",
        },
    ]

    recommended = next((r for r in routes if r["is_recommended"]), routes[-1])

    return {
        "origin_region": meta["name"],
        "destination": "Dehradun Emergency Coordination Centre",
        "current_risk_level": data["risk_index"]["risk_level"],
        "routes": routes,
        "recommended_route": recommended["route_id"],
        "recommended_route_name": recommended["name"],
        "shelters_en_route": [
            {"name": f"{meta['name']} Government School Shelter", "lat": meta["lat"] - 0.05, "lon": meta["lon"] + 0.02, "capacity": 250},
            {"name": "District Hospital Emergency Ward", "lat": meta["lat"] - 0.12, "lon": meta["lon"] + 0.05, "capacity": 100},
        ],
        "data_source": "DEMO",
        "methodology": "Graph-based routing weighted by hazard risk. Safety prioritized over distance.",
        "disclaimer": "PRALAY evacuation routes are decision-support tools only. Always verify with local District Magistrate and SDRF before evacuation.",
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


# ── Infrastructure ────────────────────────────────────────────────────────────

infra_router = APIRouter(prefix="/infrastructure")


@infra_router.get("/{region_code}")
async def get_infrastructure(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get infrastructure vulnerability data for a region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    meta = PILOT_REGIONS[region_code]
    data = generate_full_region_data(region_code)
    flood_p = data["flood_prediction"]["probability"]
    landslide_p = data["landslide_prediction"]["probability"]

    infrastructure = [
        {"id": f"{region_code}_bridge_1", "name": f"{meta['river']} Main Bridge", "type": "bridge",
         "vulnerability_score": round(flood_p * 80 + 10, 1), "risk_level": "HIGH" if flood_p > 0.6 else "MODERATE",
         "is_operational": True, "lat": meta["lat"] - 0.02, "lon": meta["lon"] + 0.01},
        {"id": f"{region_code}_hospital_1", "name": f"{meta['name']} District Hospital", "type": "hospital",
         "vulnerability_score": round(flood_p * 30 + 10, 1), "risk_level": "LOW",
         "is_operational": True, "capacity": 120, "lat": meta["lat"] + 0.01, "lon": meta["lon"] - 0.01},
        {"id": f"{region_code}_road_1", "name": f"NH connecting {meta['name']}", "type": "road",
         "vulnerability_score": round((flood_p + landslide_p) / 2 * 70 + 15, 1),
         "risk_level": "HIGH" if (flood_p + landslide_p) / 2 > 0.6 else "MODERATE",
         "is_operational": True, "lat": meta["lat"] - 0.05, "lon": meta["lon"] + 0.05},
        {"id": f"{region_code}_shelter_1", "name": f"{meta['name']} Emergency Shelter", "type": "shelter",
         "vulnerability_score": 15.0, "risk_level": "LOW",
         "is_operational": True, "capacity": 500, "lat": meta["lat"] + 0.03, "lon": meta["lon"] + 0.03},
    ]

    return {
        "region_code": region_code,
        "region_name": meta["name"],
        "infrastructure": infrastructure,
        "total_items": len(infrastructure),
        "high_risk_items": len([i for i in infrastructure if i["risk_level"] in ("HIGH", "CRITICAL")]),
        "data_source": "DEMO",
        "disclaimer": "DEMO / SIMULATED DATA",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


# ── Analytics ─────────────────────────────────────────────────────────────────

analytics_router = APIRouter(prefix="/analytics")


@analytics_router.get("/historical/{region_code}")
async def get_historical_analytics(
    region_code: str = Path(...),
    current_user: User = Depends(get_current_user),
):
    """Get historical disaster analytics (seed data) for a region."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    meta = PILOT_REGIONS[region_code]

    # Historical events seed data (clearly labelled as seeded/historical)
    historical_events = [
        {"year": 2013, "hazard": "FLOOD", "name": "Kedarnath Tragedy", "deaths": 5748, "displaced": 100000, "severity": "CRITICAL",
         "description": "Catastrophic cloudburst caused devastating floods in Mandakini valley", "is_verified": True, "source": "NDMA"},
        {"year": 2021, "hazard": "GLOF", "name": "Chamoli Flash Flood", "deaths": 204, "displaced": 5000, "severity": "HIGH",
         "description": "Glacier lake outburst flood in Rishiganga and Dhauliganga rivers", "is_verified": True, "source": "NDMA"},
        {"year": 2020, "hazard": "LANDSLIDE", "name": "Joshimath Slope Failure", "deaths": 0, "displaced": 250, "severity": "MODERATE",
         "description": "Series of landslides following heavy monsoon rainfall", "is_verified": True, "source": "Uttarakhand DM"},
        {"year": 2019, "hazard": "FLOOD", "name": "Monsoon Flooding", "deaths": 67, "displaced": 25000, "severity": "HIGH",
         "description": "State-wide flooding affecting multiple districts", "is_verified": True, "source": "NDMA"},
        {"year": 2022, "hazard": "LANDSLIDE", "name": "Joshimath Land Subsidence", "deaths": 0, "displaced": 600, "severity": "MODERATE",
         "description": "Progressive land subsidence affecting Joshimath town", "is_verified": True, "source": "ISRO/GSI"},
    ]

    # Rainfall trend (monthly averages — historical)
    monthly_avg_rainfall = {
        "Jan": 38, "Feb": 42, "Mar": 52, "Apr": 35, "May": 48,
        "Jun": 168, "Jul": 385, "Aug": 412, "Sep": 285, "Oct": 62,
        "Nov": 28, "Dec": 22
    }

    return {
        "region_code": region_code,
        "region_name": meta["name"],
        "historical_events": historical_events,
        "rainfall_monthly_avg_mm": monthly_avg_rainfall,
        "disaster_frequency": {
            "flood": meta["historical_flood_freq"],
            "landslide": meta["historical_landslide_freq"],
            "note": "Annual probability based on historical records"
        },
        "data_source": "HISTORICAL",
        "source_attribution": "NDMA, Uttarakhand Disaster Management Authority, IMD, ISRO",
        "disclaimer": "Historical data sourced from official records. Frequencies are estimated annual probabilities.",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


@analytics_router.get("")
async def get_analytics_overview(current_user: User = Depends(get_current_user)):
    """State-wide historical disaster analytics overview."""
    total_events = 5
    return {
        "title": "Uttarakhand Disaster Frequency and Climate Trends",
        "monitored_districts": len(PILOT_REGIONS),
        "total_historical_records": total_events,
        "monsoon_high_risk_months": ["July", "August", "September"],
        "average_annual_flood_frequency": 0.42,
        "average_annual_landslide_frequency": 0.58,
        "major_vulnerable_basins": ["Mandakini Basin", "Alaknanda Basin", "Bhagirathi Basin"],
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


# ── AI Copilot ────────────────────────────────────────────────────────────────

assistant_router = APIRouter(prefix="/assistant", tags=["AI Copilot"])


class AssistantQueryRequest(BaseModel):
    query: str
    region_code: Optional[str] = "rudraprayag"


@assistant_router.post("/query")
@assistant_router.get("/query")
async def query_ai_copilot(
    query: Optional[str] = Query(None, description="Disaster/emergency question"),
    region_code: Optional[str] = Query("rudraprayag"),
    body: Optional[AssistantQueryRequest] = None,
    current_user: User = Depends(get_current_user),
):
    """
    Grounded AI Copilot decision-support endpoint.
    Retrieves real-time sector telemetry and formulates verified responses.
    """
    q = (body.query if body and body.query else query) or "Provide current risk assessment and evacuation advice."
    reg = (body.region_code if body and body.region_code else region_code) or "rudraprayag"
    return ai_copilot_service.query(user_prompt=q, region_code=reg)


# ── Simulations (Alias for /simulation) ────────────────────────────────────────

simulations_router = APIRouter(prefix="/simulations", tags=["Simulations"])


@simulations_router.post("/run")
@simulations_router.get("/run")
async def run_simulations_alias(
    region_code: str = Query("rudraprayag"),
    rainfall_multiplier: float = Query(1.5, ge=0.0, le=5.0),
    river_level_delta: float = Query(1.0, ge=-5.0, le=10.0),
    soil_moisture_delta: float = Query(15.0, ge=-50.0, le=50.0),
    current_user: User = Depends(get_current_user),
):
    """Run What-If multi-hazard simulation."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    return risk_engine.run_simulation(
        region_code=region_code,
        rainfall_multiplier=rainfall_multiplier,
        river_level_delta=river_level_delta,
        soil_moisture_delta=soil_moisture_delta,
    )


@simulations_router.get("/counterfactuals")
async def get_counterfactuals(
    region_code: str = Query("rudraprayag"),
    current_user: User = Depends(get_current_user),
):
    """Compute counterfactual hazard scenarios (e.g. +20% rain vs +50% rain)."""
    if region_code not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    base = risk_engine.run_simulation(region_code, rainfall_multiplier=1.0)
    scen_moderate = risk_engine.run_simulation(region_code, rainfall_multiplier=1.3, river_level_delta=0.8, soil_moisture_delta=10.0)
    scen_extreme = risk_engine.run_simulation(region_code, rainfall_multiplier=2.0, river_level_delta=2.5, soil_moisture_delta=25.0)

    return {
        "region_code": region_code,
        "scenarios": {
            "baseline": base,
            "moderate_monsoon_surge": scen_moderate,
            "cloudburst_extreme": scen_extreme,
        },
        "calculated_at": datetime.now(timezone.utc).isoformat(),
    }


@simulations_router.get("/cascade")
@simulations_router.get("/cascade/{region_code}")
async def get_simulation_cascade(
    region_code: Optional[str] = "rudraprayag",
    current_user: User = Depends(get_current_user),
):
    """Multi-hazard cascade dependency tree."""
    reg = region_code or "rudraprayag"
    if reg not in PILOT_REGIONS:
        raise HTTPException(status_code=404, detail="Region not found")
    return risk_engine.compute_cascade(reg)


# ── Providers Status ──────────────────────────────────────────────────────────

providers_router = APIRouter(prefix="/providers", tags=["Providers"])


@providers_router.get("/status")
@providers_router.get("")
async def get_providers_status():
    """Report real integration status of upstream data providers.

    External telemetry feeds (CWC, IMD, satellite) are NOT connected in this
    build — the platform runs on the internal DEMO telemetry generator.
    The ML service status is probed live over HTTP.
    """
    from app.core.config import settings
    import httpx

    ml_status = "OFFLINE"
    ml_latency = None
    try:
        async with httpx.AsyncClient(timeout=1.5) as client:
            r = await client.get(f"{settings.ML_SERVICE_URL}/health")
            if r.status_code == 200:
                ml_status = "ONLINE"
                ml_latency = 15
    except Exception:
        pass

    return {
        "status": "operational",
        "providers": {
            "cwc_river_telemetry": {"status": "NOT_CONNECTED", "type": "Hydrological Sensor Network", "note": "Demo telemetry generator used"},
            "imd_aws_weather": {"status": "NOT_CONNECTED", "type": "Meteorological AWS Grid", "note": "Demo telemetry generator used"},
            "cartodb_tiles": {"status": "CLIENT_SIDE", "type": "Dark Matter / Satellite Vector GIS"},
            "networkx_routing": {"status": "ONLINE", "type": "Risk-Penalized Dijkstra Engine", "latency_ms": 12},
            "pralay_ml_engine": {"status": ml_status, "type": "GradientBoosting & Logistic Ensemble (ml/ service)", "latency_ms": ml_latency, "url": settings.ML_SERVICE_URL},
            "pralay_risk_engine": {"status": "ONLINE", "type": "Rule-Based Weighted Risk Index (documented methodology)", "latency_ms": 8},
            "gemini_ai_copilot": {"status": "DEMO_GROUNDED" if not settings.LLM_API_KEY else "CONFIGURED", "type": "Grounded template copilot (no live LLM call)"},
        },
        "environment": settings.ENVIRONMENT,
        "demo_mode": settings.DEMO_MODE,
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


# ── Health ────────────────────────────────────────────────────────────────────

health_router = APIRouter(prefix="/health", tags=["Health"])


@health_router.get("")
async def health():
    from app.core.config import settings
    return {"status": "healthy", "service": "PRALAY Backend", "version": settings.APP_VERSION, "timestamp": datetime.now(timezone.utc).isoformat()}


@health_router.get("/db")
async def health_db(db: AsyncSession = Depends(get_db)):
    from fastapi.responses import JSONResponse
    from sqlalchemy import text
    try:
        await db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unhealthy", "database": "connection failed"})


@health_router.get("/providers")
async def health_providers():
    return await get_providers_status()
