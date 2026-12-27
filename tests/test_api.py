"""
PRALAY Comprehensive End-to-End System Test Suite.
Verifies all core FastAPI backend endpoints, NetworkX evacuation planning,
risk assessment engine, grounded AI Copilot, and ML inference pipelines.
"""
import pytest
import sys
import os

# Add backend and ml to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backend')))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import httpx
from app.main import app
from ml.inference.predict import predict_region_risk
from app.services.evacuation_engine import evacuation_engine
from app.services.ai_copilot import ai_copilot_service


@pytest.fixture
def anyio_backend():
    return 'asyncio'


@pytest.mark.anyio
async def test_health_and_providers():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Health check
        res = await client.get("/api/v1/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "healthy"
        assert "version" in data

        # Providers status
        p_res = await client.get("/api/v1/providers/status")
        assert p_res.status_code == 200
        p_data = p_res.json()
        assert p_data["status"] == "operational"
        assert "cwc_river_telemetry" in p_data["providers"]
        assert "networkx_routing" in p_data["providers"]


@pytest.mark.anyio
async def test_regions_and_weather():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # List regions
        r_res = await client.get("/api/v1/regions")
        assert r_res.status_code == 200
        r_data = r_res.json()
        assert r_data["total"] >= 5
        assert any(r["code"] == "rudraprayag" for r in r_data["regions"])

        # Weather current
        w_res = await client.get("/api/v1/weather/current")
        assert w_res.status_code == 200
        w_data = w_res.json()
        assert "weather" in w_data
        assert "rudraprayag" in w_data["weather"]
        assert "rainfall_24h" in w_data["weather"]["rudraprayag"]


@pytest.mark.anyio
async def test_risk_and_villages():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # All risk scores
        risk_res = await client.get("/api/v1/risk")
        assert risk_res.status_code == 200
        risk_data = risk_res.json()
        assert "risk_scores" in risk_data

        # Village-level vulnerability matrix
        v_res = await client.get("/api/v1/risk/villages")
        assert v_res.status_code == 200
        v_data = v_res.json()
        assert v_data["total_monitored"] >= 5
        assert any(v["name"] == "Kedarnath Dham Settlement" for v in v_data["villages"])
        assert any("BLOCKED" in v["road_connectivity"] for v in v_data["villages"])


@pytest.mark.anyio
async def test_what_if_simulations():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Simulation run
        sim_res = await client.post("/api/v1/simulations/run?region_code=rudraprayag&rainfall_multiplier=2.0")
        assert sim_res.status_code == 200
        sim_data = sim_res.json()
        assert "parameters" in sim_data
        assert sim_data["parameters"]["rainfall_multiplier"] == 2.0
        assert "baseline" in sim_data
        assert "simulated" in sim_data
        assert "changes" in sim_data

        # Counterfactual scenarios
        cf_res = await client.get("/api/v1/simulations/counterfactuals?region_code=rudraprayag")
        assert cf_res.status_code == 200
        cf_data = cf_res.json()
        assert "baseline" in cf_data["scenarios"]
        assert "cloudburst_extreme" in cf_data["scenarios"]


@pytest.mark.anyio
async def test_evacuation_routing():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        evac_res = await client.get("/api/v1/evacuation/plan?origin=kedarnath&destination=rudraprayag")
        assert evac_res.status_code == 200
        evac_data = evac_res.json()
        assert "routes" in evac_data
        assert len(evac_data["routes"]) >= 2
        assert "shelters" in evac_data
        assert evac_data["total_available_beds"] > 0

        # Verify NetworkX safety algorithm chose alternative ridge corridor over blocked road
        recommended = next(r for r in evac_data["routes"] if r["is_recommended"])
        assert recommended["type"] in ("RISK_OPTIMIZED", "ALTERNATIVE_RIDGE")
        assert "Kund Bridge" in recommended["bottlenecks"] or recommended["max_landslide_exposure"] < 0.5


@pytest.mark.anyio
async def test_grounded_ai_copilot():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        query_res = await client.post("/api/v1/assistant/query", json={"query": "What are the safe evacuation routes from Kedarnath?"})
        assert query_res.status_code == 200
        data = query_res.json()
        assert data["category"] == "EVACUATION_ROUTING"
        assert "High-Altitude Ridge Relief Corridor" in data["grounded_response"]
        assert "Kund Bridge" in data["grounded_response"]
        assert "source_citations" in data
        assert len(data["source_citations"]) > 0

        # Regression: river/weather intents must not 500 on missing keys
        river_res = await client.post("/api/v1/assistant/query", json={"query": "What is the current river discharge and flood risk?"})
        assert river_res.status_code == 200
        assert river_res.json()["category"] == "HYDRODYNAMIC_ASSESSMENT"

        weather_res = await client.post("/api/v1/assistant/query", json={"query": "What is the current weather and rainfall?"})
        assert weather_res.status_code == 200
        assert weather_res.json()["category"] == "METEOROLOGICAL_TELEMETRY"


@pytest.mark.anyio
async def test_evacuation_invalid_origin():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        bad = await client.get("/api/v1/evacuation/plan?origin=atlantis&destination=rudraprayag")
        assert bad.status_code == 400
        same = await client.get("/api/v1/evacuation/plan?origin=kedarnath&destination=kedarnath")
        assert same.status_code == 400


def test_ml_hazard_inference():
    """Unit test for machine learning hazard predictor."""
    result = predict_region_risk("rudraprayag")
    assert "composite_risk_score" in result
    assert 0 <= result["composite_risk_score"] <= 100
    assert result["risk_level"] in ["LOW", "MODERATE", "ELEVATED", "HIGH", "CRITICAL"]
    assert "flood_prediction" in result
    assert "contributing_factors" in result["flood_prediction"]
    assert "landslide_prediction" in result


def test_networkx_graph_integrity():
    """Verify Uttarakhand road network connectivity and roadblock handling."""
    res = evacuation_engine.plan_evacuation("kedarnath", "rudraprayag", avoid_blocked=True)
    assert res["origin"] == "Kedarnath"
    assert res["destination"] == "Rudraprayag Confluence"
    assert len(res["routes"]) == 3
