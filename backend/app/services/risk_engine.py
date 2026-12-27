"""PRALAY Risk Engine — computes unified risk scores."""
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc

from app.models.models import (
    Region, WeatherObservation, RiverObservation,
    HazardPrediction, RegionRiskScore, HazardType, DataSource, RiskLevel
)
from app.services.demo_provider import (
    generate_full_region_data, calculate_pralay_risk_index,
    calculate_flood_probability, calculate_landslide_probability,
    generate_weather, generate_river, generate_soil_moisture,
    PILOT_REGIONS
)
from app.core.config import settings

logger = structlog.get_logger(__name__)


class RiskEngine:
    """
    PRALAY Risk Engine
    Methodology: Risk = f(Hazard Probability × Exposure × Vulnerability × Cascade Factor)
    This is PRALAY's internal risk-index methodology and should not be interpreted as
    official disaster risk assessment. See docs/disaster-model.md.
    """

    async def compute_region_risk(
        self, region_code: str, db: Optional[AsyncSession] = None
    ) -> Dict[str, Any]:
        """Compute full risk assessment for a region."""

        # Use demo data (or query DB for live data)
        data = generate_full_region_data(region_code)
        weather = data["weather"]
        river = data["river"]
        soil = data["soil_moisture"]
        region_meta = data["region_meta"]
        flood = data["flood_prediction"]
        landslide = data["landslide_prediction"]
        risk = data["risk_index"]

        return {
            "region_code": region_code,
            "region_name": region_meta["name"],
            "pralay_risk_index": risk["overall_score"],
            "risk_level": risk["risk_level"],
            "flood_probability": flood["probability"],
            "flood_risk_level": flood["risk_level"],
            "landslide_probability": landslide["probability"],
            "landslide_risk_level": landslide["risk_level"],
            "risk_breakdown": {
                "flood": risk["flood_score"],
                "landslide": risk["landslide_score"],
                "rainfall": risk["rainfall_score"],
                "river": risk["river_score"],
                "infrastructure": risk["infrastructure_score"],
                "exposure": risk["exposure_score"],
            },
            "cascade_factor": risk["cascade_factor"],
            "population_at_risk": risk["population_at_risk"],
            "weather": weather,
            "river": river,
            "soil_moisture": soil,
            "flood_factors": flood["contributing_factors"],
            "landslide_factors": landslide["contributing_factors"],
            "data_source": "DEMO",
            "calculated_at": datetime.now(timezone.utc).isoformat(),
            "disclaimer": "PRALAY Risk Index is a decision-support tool. Does not replace official emergency management authority warnings.",
        }

    async def compute_all_regions(self) -> Dict[str, Any]:
        """Compute risk for all pilot regions."""
        results = {}
        for code in PILOT_REGIONS:
            try:
                results[code] = await self.compute_region_risk(code)
            except Exception as e:
                logger.error("risk_computation_failed", region=code, error=str(e))
                results[code] = {"error": str(e), "region_code": code}
        return results

    def run_simulation(
        self,
        region_code: str,
        rainfall_multiplier: float = 1.0,
        river_level_delta: float = 0.0,
        soil_moisture_delta: float = 0.0,
    ) -> Dict[str, Any]:
        """
        What-if simulation engine.
        Applies parameter changes to base conditions and recalculates risk.
        CLEARLY LABELLED AS SIMULATION.
        """
        region_meta = PILOT_REGIONS.get(region_code, PILOT_REGIONS["rudraprayag"])

        # Base conditions
        base_weather = generate_weather(region_code)
        base_river = generate_river(region_code)
        base_soil = generate_soil_moisture(region_code)

        # Apply simulation parameters
        sim_weather = {
            **base_weather,
            "rainfall_1h": base_weather["rainfall_1h"] * rainfall_multiplier,
            "rainfall_3h": base_weather["rainfall_3h"] * rainfall_multiplier,
            "rainfall_6h": base_weather["rainfall_6h"] * rainfall_multiplier,
            "rainfall_24h": base_weather["rainfall_24h"] * rainfall_multiplier,
            "rainfall_72h": base_weather["rainfall_72h"] * rainfall_multiplier,
        }
        sim_river_level = max(0.0, base_river["water_level"] + river_level_delta)
        sim_soil = min(100, max(0, base_soil + soil_moisture_delta))

        # Compute simulated predictions
        sim_flood = calculate_flood_probability(
            rainfall_1h=sim_weather["rainfall_1h"],
            rainfall_24h=sim_weather["rainfall_24h"],
            rainfall_72h=sim_weather["rainfall_72h"],
            river_level=sim_river_level,
            river_warning=base_river["warning_level"],
            river_danger=base_river["danger_level"],
            soil_moisture=sim_soil,
            elevation=region_meta["elevation_mean"],
            historical_flood_freq=region_meta["historical_flood_freq"],
        )
        sim_landslide = calculate_landslide_probability(
            rainfall_1h=sim_weather["rainfall_1h"],
            rainfall_24h=sim_weather["rainfall_24h"],
            soil_moisture=sim_soil,
            slope=region_meta["slope_mean"],
            elevation=region_meta["elevation_mean"],
            historical_landslide_freq=region_meta["historical_landslide_freq"],
        )

        # Base predictions for comparison
        base_flood = calculate_flood_probability(
            rainfall_1h=base_weather["rainfall_1h"],
            rainfall_24h=base_weather["rainfall_24h"],
            rainfall_72h=base_weather["rainfall_72h"],
            river_level=base_river["water_level"],
            river_warning=base_river["warning_level"],
            river_danger=base_river["danger_level"],
            soil_moisture=base_soil,
            elevation=region_meta["elevation_mean"],
            historical_flood_freq=region_meta["historical_flood_freq"],
        )
        base_landslide = calculate_landslide_probability(
            rainfall_1h=base_weather["rainfall_1h"],
            rainfall_24h=base_weather["rainfall_24h"],
            soil_moisture=base_soil,
            slope=region_meta["slope_mean"],
            elevation=region_meta["elevation_mean"],
            historical_landslide_freq=region_meta["historical_landslide_freq"],
        )

        sim_risk = calculate_pralay_risk_index(
            flood_prob=sim_flood["probability"],
            landslide_prob=sim_landslide["probability"],
            rainfall_24h=sim_weather["rainfall_24h"],
            river_level_ratio=sim_river_level / base_river["danger_level"],
            population=region_meta["population"],
            elevation=region_meta["elevation_mean"],
        )
        base_risk = calculate_pralay_risk_index(
            flood_prob=base_flood["probability"],
            landslide_prob=base_landslide["probability"],
            rainfall_24h=base_weather["rainfall_24h"],
            river_level_ratio=base_river["water_level"] / base_river["danger_level"],
            population=region_meta["population"],
            elevation=region_meta["elevation_mean"],
        )

        # Cascade effects
        cascade = []
        if sim_weather["rainfall_24h"] > 100:
            cascade.append("Extreme rainfall likely to trigger soil saturation cascade")
        if sim_soil > 80:
            cascade.append("Saturated soil significantly increases landslide probability")
        if sim_river_level > base_river["warning_level"]:
            cascade.append("River above warning level — downstream villages at risk")
        if sim_flood["probability"] > 0.6 and sim_landslide["probability"] > 0.5:
            cascade.append("Combined flood + landslide: road blockage probability HIGH")
            cascade.append("Village isolation risk elevated — emergency response window shortened")

        return {
            "simulation_id": f"sim_{region_code}_{int(datetime.now(timezone.utc).timestamp())}",
            "region": region_meta["name"],
            "parameters": {
                "rainfall_multiplier": rainfall_multiplier,
                "river_level_delta": river_level_delta,
                "soil_moisture_delta": soil_moisture_delta,
            },
            "baseline": {
                "flood_probability": base_flood["probability"],
                "landslide_probability": base_landslide["probability"],
                "overall_risk_score": base_risk["overall_score"],
                "risk_level": base_risk["risk_level"],
            },
            "simulated": {
                "flood_probability": sim_flood["probability"],
                "landslide_probability": sim_landslide["probability"],
                "overall_risk_score": sim_risk["overall_score"],
                "risk_level": sim_risk["risk_level"],
                "population_at_risk": sim_risk["population_at_risk"],
            },
            "changes": {
                "flood_change": round(sim_flood["probability"] - base_flood["probability"], 3),
                "landslide_change": round(sim_landslide["probability"] - base_landslide["probability"], 3),
                "risk_change": round(sim_risk["overall_score"] - base_risk["overall_score"], 1),
            },
            "cascade_effects": cascade,
            "infrastructure_impact": "HIGH" if sim_flood["probability"] > 0.7 else "MODERATE" if sim_flood["probability"] > 0.4 else "LOW",
            "evacuation_difficulty": "EXTREME" if (sim_flood["probability"] > 0.7 and sim_landslide["probability"] > 0.6) else
                                    "HIGH" if sim_flood["probability"] > 0.5 else "MODERATE",
            "disclaimer": "SIMULATION — NOT A REAL-WORLD FORECAST. Results are based on PRALAY's internal risk model and should not be used for official emergency planning without verification.",
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    def compute_cascade(self, region_code: str) -> Dict[str, Any]:
        """Compute cascade disaster dependency graph."""
        data = generate_full_region_data(region_code)
        flood_p = data["flood_prediction"]["probability"]
        landslide_p = data["landslide_prediction"]["probability"]
        rainfall = data["weather"]["rainfall_24h"]
        river_level = data["river"]["water_level"]
        river_danger = data["river"]["danger_level"]

        def risk_from_p(p: float) -> str:
            if p >= 0.8: return "CRITICAL"
            if p >= 0.6: return "HIGH"
            if p >= 0.4: return "ELEVATED"
            if p >= 0.2: return "MODERATE"
            return "LOW"

        sat_p = min(1.0, data["soil_moisture"] / 100.0)
        road_block_p = min(1.0, (landslide_p * 0.7 + flood_p * 0.3))
        isolation_p = min(1.0, road_block_p * 0.85)
        response_p = min(1.0, isolation_p * 0.9)

        nodes = [
            {"id": "extreme_rainfall", "label": "Extreme Rainfall", "probability": min(1.0, rainfall / 150),
             "severity": risk_from_p(min(1.0, rainfall / 150)),
             "description": f"24h rainfall: {rainfall:.1f} mm", "mitigation": "Monitor IMD forecasts and issue early advisories", "dependencies": []},
            {"id": "soil_saturation", "label": "Soil Saturation", "probability": sat_p,
             "severity": risk_from_p(sat_p),
             "description": f"Soil moisture: {data['soil_moisture']:.0f}%", "mitigation": "Alert farmers; avoid agricultural vehicles on slopes", "dependencies": ["extreme_rainfall"]},
            {"id": "landslide", "label": "Landslide / Debris Flow", "probability": landslide_p,
             "severity": risk_from_p(landslide_p),
             "description": f"Landslide probability: {landslide_p*100:.0f}%", "mitigation": "Evacuate high-slope villages; close mountain roads", "dependencies": ["soil_saturation", "extreme_rainfall"]},
            {"id": "river_rise", "label": "Rapid River Level Rise", "probability": flood_p,
             "severity": risk_from_p(flood_p),
             "description": f"River at {river_level:.2f}m vs danger {river_danger:.1f}m", "mitigation": "Alert downstream populations; open flood gates if applicable", "dependencies": ["extreme_rainfall", "landslide"]},
            {"id": "flash_flood", "label": "Flash Flood", "probability": flood_p,
             "severity": risk_from_p(flood_p),
             "description": "Sudden high-velocity flood wave in river channels", "mitigation": "Immediately move people above flood line; coordinate with SDRF", "dependencies": ["river_rise"]},
            {"id": "road_blockage", "label": "Road / Bridge Blockage", "probability": road_block_p,
             "severity": risk_from_p(road_block_p),
             "description": "Critical mountain roads blocked by landslides or flooding", "mitigation": "Deploy NHAI rapid clearance teams; prepare airlift capacity", "dependencies": ["landslide", "flash_flood"]},
            {"id": "village_isolation", "label": "Village Isolation", "probability": isolation_p,
             "severity": risk_from_p(isolation_p),
             "description": "Villages cut off from emergency services and supplies", "mitigation": "Pre-position emergency supplies; activate helicopter rescue", "dependencies": ["road_blockage"]},
            {"id": "response_delay", "label": "Emergency Response Delay", "probability": response_p,
             "severity": risk_from_p(response_p),
             "description": "Delayed rescue operations due to access constraints", "mitigation": "Pre-deploy NDRF/SDRF before peak hazard window", "dependencies": ["village_isolation"]},
        ]

        edges = [
            {"from": "extreme_rainfall", "to": "soil_saturation"},
            {"from": "extreme_rainfall", "to": "landslide"},
            {"from": "extreme_rainfall", "to": "river_rise"},
            {"from": "soil_saturation", "to": "landslide"},
            {"from": "landslide", "to": "road_blockage"},
            {"from": "landslide", "to": "river_rise"},
            {"from": "river_rise", "to": "flash_flood"},
            {"from": "flash_flood", "to": "road_blockage"},
            {"from": "road_blockage", "to": "village_isolation"},
            {"from": "village_isolation", "to": "response_delay"},
        ]

        return {
            "region_code": region_code,
            "region_name": data["region_meta"]["name"],
            "trigger": "extreme_rainfall",
            "nodes": nodes,
            "edges": edges,
            "source": "DEMO",
            "calculated_at": datetime.now(timezone.utc).isoformat(),
        }


risk_engine = RiskEngine()
