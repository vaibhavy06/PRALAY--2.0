"""PRALAY Dashboard API."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.auth.dependencies import get_current_user
from app.models.models import User
from app.services.risk_engine import risk_engine
from app.services.demo_provider import PILOT_REGIONS, generate_full_region_data
from app.schemas.schemas import AlertSeverity

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("")
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get main command center dashboard data.
    Returns aggregated risk KPIs for all pilot regions.
    """
    all_regions = {}
    active_alerts = []
    high_risk_regions = []
    total_population_at_risk = 0

    for code in PILOT_REGIONS:
        data = generate_full_region_data(code)
        all_regions[code] = data

        risk = data["risk_index"]
        total_population_at_risk += risk["population_at_risk"]

        if risk["risk_level"] in ("HIGH", "CRITICAL"):
            high_risk_regions.append({
                "code": code,
                "name": data["region_meta"]["name"],
                "risk_level": risk["risk_level"],
                "overall_score": risk["overall_score"],
                "population": data["region_meta"]["population"],
            })

        # Auto-generate alerts based on the same thresholds as /alerts
        from app.services.alert_config import get_thresholds
        th = get_thresholds()
        flood_p = data["flood_prediction"]["probability"]
        landslide_p = data["landslide_prediction"]["probability"]
        if flood_p >= th["flood_watch"]:
            active_alerts.append({
                "hazard": "FLOOD",
                "severity": "CRITICAL" if flood_p >= th["flood_critical"] else "WARNING" if flood_p >= th["flood_warning"] else "WATCH",
                "region": data["region_meta"]["name"],
                "probability": flood_p,
                "title": f"Flood Risk: {data['region_meta']['name']}",
                "description": f"Flood probability at {flood_p*100:.0f}%",
                "data_source": "DEMO",
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
        if landslide_p >= th["landslide_watch"]:
            active_alerts.append({
                "hazard": "LANDSLIDE",
                "severity": "CRITICAL" if landslide_p >= th["landslide_critical"] else "WARNING" if landslide_p >= th["landslide_warning"] else "WATCH",
                "region": data["region_meta"]["name"],
                "probability": landslide_p,
                "title": f"Landslide Risk: {data['region_meta']['name']}",
                "description": f"Landslide probability at {landslide_p*100:.0f}%",
                "data_source": "DEMO",
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

    # Compute aggregate PRALAY Risk Index (highest risk region drives headline)
    max_risk = max(all_regions.values(), key=lambda d: d["risk_index"]["overall_score"])
    highest_score = max_risk["risk_index"]["overall_score"]
    avg_score = sum(d["risk_index"]["overall_score"] for d in all_regions.values()) / len(all_regions)

    # Aggregate KPIs
    avg_rainfall = sum(d["weather"]["rainfall_24h"] for d in all_regions.values()) / len(all_regions)
    avg_flood_prob = sum(d["flood_prediction"]["probability"] for d in all_regions.values()) / len(all_regions)
    avg_landslide_prob = sum(d["landslide_prediction"]["probability"] for d in all_regions.values()) / len(all_regions)
    avg_soil = sum(d["soil_moisture"] for d in all_regions.values()) / len(all_regions)

    # River status (from highest risk region)
    river_data = max_risk["river"]

    critical_alerts = [a for a in active_alerts if a["severity"] == "CRITICAL"]

    return {
        "pralay_risk_index": round(highest_score, 1),
        "average_risk_index": round(avg_score, 1),
        "risk_level": max_risk["risk_index"]["risk_level"],
        "active_alerts": len(active_alerts),
        "critical_alerts": len(critical_alerts),
        "high_risk_zones": len(high_risk_regions),
        "population_at_risk": total_population_at_risk,
        "rainfall_intensity_24h": round(avg_rainfall, 1),
        "river_level": river_data["water_level"],
        "river_trend": river_data["trend"],
        "river_name": river_data["river_name"],
        "soil_saturation": round(avg_soil, 1),
        "flood_probability": round(avg_flood_prob, 3),
        "landslide_probability": round(avg_landslide_prob, 3),
        "risk_breakdown": {
            "flood": round(sum(d["risk_index"]["flood_score"] for d in all_regions.values()) / len(all_regions), 1),
            "landslide": round(sum(d["risk_index"]["landslide_score"] for d in all_regions.values()) / len(all_regions), 1),
            "rainfall": round(sum(d["risk_index"]["rainfall_score"] for d in all_regions.values()) / len(all_regions), 1),
            "river": round(sum(d["risk_index"]["river_score"] for d in all_regions.values()) / len(all_regions), 1),
            "infrastructure": round(sum(d["risk_index"]["infrastructure_score"] for d in all_regions.values()) / len(all_regions), 1),
            "exposure": round(sum(d["risk_index"]["exposure_score"] for d in all_regions.values()) / len(all_regions), 1),
        },
        "top_alerts": active_alerts[:5],
        "high_risk_regions": sorted(high_risk_regions, key=lambda x: x["overall_score"], reverse=True),
        "regions_summary": {
            code: {
                "name": data["region_meta"]["name"],
                "risk_level": data["risk_index"]["risk_level"],
                "overall_score": data["risk_index"]["overall_score"],
                "flood_probability": data["flood_prediction"]["probability"],
                "landslide_probability": data["landslide_prediction"]["probability"],
            }
            for code, data in all_regions.items()
        },
        "data_source": "DEMO",
        "disclaimer": "DEMO / SIMULATED DATA — All values are synthetically generated for demonstration.",
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }
