"""PRALAY Main FastAPI Application."""
import structlog
from contextlib import asynccontextmanager
from sqlalchemy import text
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import engine, Base
import app.models.models  # noqa: F401 — ensure all ORM models are registered on Base.metadata
from app.api.auth import router as auth_router
from app.api.dashboard import router as dashboard_router
from app.api.admin import router as admin_router
from app.api.core_routes import (
    regions_router, weather_router, rivers_router,
    hazards_router, risk_router, alerts_router,
    simulation_router, cascade_router, maps_router,
    evacuation_router, infra_router, analytics_router,
    health_router, assistant_router, simulations_router,
    providers_router,
)

logger = structlog.get_logger(__name__)

API_PREFIX = "/api/v1"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown."""
    logger.info("pralay_starting", version=settings.APP_VERSION, environment=settings.ENVIRONMENT)

    # Create tables on startup
    try:
        async with engine.begin() as conn:
            if "sqlite" not in settings.DATABASE_URL:
                try:
                    await conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
                except Exception:
                    pass
            await conn.run_sync(Base.metadata.create_all)
        logger.info("database_initialized", db_dialect=settings.DATABASE_URL.split("://", 1)[0])
    except Exception as e:
        logger.error("database_init_failed", error=str(e))
        if settings.ENVIRONMENT != "development":
            raise

    yield

    logger.info("pralay_shutting_down")
    await engine.dispose()


app = FastAPI(
    title="PRALAY API",
    description="""
## PRALAY — AI-Driven Multi-Hazard Natural Disaster Prediction Platform

**Predict. Prepare. Protect.**

PRALAY is an AI-powered natural disaster intelligence platform focused on Uttarakhand, India.

### Scientific Transparency
All predictions are probabilistic risk estimates from PRALAY's internal models.
They should NOT replace official emergency management authority warnings.
Data labelled DEMO is synthetically generated for demonstration purposes.

### Data Labels
- **LIVE**: Real-time sensor / API data
- **FORECAST**: Model-generated forecast
- **HISTORICAL**: Verified historical records
- **DEMO**: Synthetically generated demonstration data
- **SIMULATED**: What-if simulation output
- **STALE**: Cached data older than threshold
    """,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global Exception Handler ──────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("unhandled_exception", error=str(exc), path=request.url.path, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "An internal server error occurred. Please try again.",
            }
        }
    )


# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(dashboard_router, prefix=API_PREFIX)
app.include_router(admin_router, prefix=API_PREFIX)
app.include_router(regions_router, prefix=API_PREFIX)
app.include_router(weather_router, prefix=API_PREFIX)
app.include_router(rivers_router, prefix=API_PREFIX)
app.include_router(hazards_router, prefix=API_PREFIX)
app.include_router(risk_router, prefix=API_PREFIX)
app.include_router(alerts_router, prefix=API_PREFIX)
app.include_router(simulation_router, prefix=API_PREFIX)
app.include_router(cascade_router, prefix=API_PREFIX)
app.include_router(maps_router, prefix=API_PREFIX)
app.include_router(evacuation_router, prefix=API_PREFIX)
app.include_router(infra_router, prefix=API_PREFIX)
app.include_router(analytics_router, prefix=API_PREFIX)
app.include_router(health_router, prefix=API_PREFIX)
app.include_router(assistant_router, prefix=API_PREFIX)
app.include_router(simulations_router, prefix=API_PREFIX)
app.include_router(providers_router, prefix=API_PREFIX)


@app.get("/")
async def root():
    return {
        "name": "PRALAY API",
        "version": settings.APP_VERSION,
        "description": "AI-Driven Multi-Hazard Natural Disaster Prediction Platform",
        "docs": "/api/docs",
        "health": "/api/v1/health",
        "demo_mode": settings.DEMO_MODE,
        "disclaimer": "PRALAY is a decision-support and early-warning research platform. Predictions should not replace official emergency-management authorities.",
    }
