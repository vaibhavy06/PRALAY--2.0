"""PRALAY Pydantic Schemas."""
from datetime import datetime
from typing import Optional, List, Dict, Any
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, field_validator
from app.models.models import UserRole, RiskLevel, AlertSeverity, AlertStatus, HazardType, DataSource


# ── Generic Response ──────────────────────────────────────────────────────────

class SuccessResponse(BaseModel):
    success: bool = True
    message: Optional[str] = None
    data: Optional[Any] = None


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    success: bool = False
    error: ErrorDetail


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    per_page: int
    pages: int


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: EmailStr
    username: str = Field(..., min_length=3, max_length=50)
    full_name: Optional[str] = None
    password: str = Field(..., min_length=8, max_length=100)
    phone: Optional[str] = None
    organization: Optional[str] = None

    @field_validator("username")
    @classmethod
    def username_alphanumeric(cls, v: str) -> str:
        if not v.replace("_", "").replace("-", "").isalnum():
            raise ValueError("Username must be alphanumeric (underscores and hyphens allowed)")
        return v.lower()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshRequest(BaseModel):
    refresh_token: str


# ── User ──────────────────────────────────────────────────────────────────────

class UserResponse(BaseModel):
    id: UUID
    email: str
    username: str
    full_name: Optional[str]
    role: UserRole
    is_active: bool
    is_verified: bool
    phone: Optional[str]
    organization: Optional[str]
    created_at: datetime
    last_login: Optional[datetime]

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    organization: Optional[str] = None


# ── Region ────────────────────────────────────────────────────────────────────

class RegionResponse(BaseModel):
    id: UUID
    name: str
    name_local: Optional[str]
    code: str
    region_type: Optional[str]
    state: str
    country: str
    area_sq_km: Optional[float]
    elevation_min: Optional[float]
    elevation_max: Optional[float]
    elevation_mean: Optional[float]
    population: Optional[int]
    population_density: Optional[float]
    is_active: bool

    model_config = {"from_attributes": True}


class RegionWithRiskResponse(RegionResponse):
    risk_score: Optional["RiskScoreResponse"] = None
    latest_weather: Optional["WeatherObservationResponse"] = None
    latest_river: Optional["RiverObservationResponse"] = None


# ── Weather ───────────────────────────────────────────────────────────────────

class WeatherObservationResponse(BaseModel):
    id: UUID
    region_id: UUID
    observed_at: datetime
    source: DataSource
    provider: Optional[str]
    rainfall_1h: Optional[float]
    rainfall_3h: Optional[float]
    rainfall_6h: Optional[float]
    rainfall_24h: Optional[float]
    rainfall_72h: Optional[float]
    temperature: Optional[float]
    humidity: Optional[float]
    pressure: Optional[float]
    wind_speed: Optional[float]
    wind_direction: Optional[float]
    cloud_cover: Optional[float]
    weather_condition: Optional[str]
    confidence: float

    model_config = {"from_attributes": True}


# ── River ─────────────────────────────────────────────────────────────────────

class RiverObservationResponse(BaseModel):
    id: UUID
    region_id: UUID
    river_name: str
    observed_at: datetime
    source: DataSource
    provider: Optional[str]
    water_level: Optional[float]
    water_level_change_1h: Optional[float]
    flow_rate: Optional[float]
    warning_level: Optional[float]
    danger_level: Optional[float]
    normal_level: Optional[float]
    trend: Optional[str]
    is_above_warning: bool
    is_above_danger: bool
    confidence: float

    model_config = {"from_attributes": True}


# ── Hazard Prediction ─────────────────────────────────────────────────────────

class HazardPredictionResponse(BaseModel):
    id: UUID
    region_id: UUID
    hazard_type: HazardType
    predicted_at: datetime
    prediction_horizon_hours: int
    probability: float
    risk_level: RiskLevel
    confidence: Optional[float]
    model_version: Optional[str]
    model_name: Optional[str]
    contributing_factors: Optional[List[Dict[str, Any]]]
    source: DataSource

    model_config = {"from_attributes": True}


# ── Risk Score ────────────────────────────────────────────────────────────────

class RiskScoreResponse(BaseModel):
    id: UUID
    region_id: UUID
    calculated_at: datetime
    overall_score: float
    risk_level: RiskLevel
    flood_score: Optional[float]
    landslide_score: Optional[float]
    rainfall_score: Optional[float]
    river_score: Optional[float]
    infrastructure_score: Optional[float]
    exposure_score: Optional[float]
    cascade_factor: Optional[float]
    population_at_risk: Optional[int]
    source: DataSource
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Alert ─────────────────────────────────────────────────────────────────────

class AlertResponse(BaseModel):
    id: UUID
    region_id: UUID
    hazard_type: HazardType
    severity: AlertSeverity
    status: AlertStatus
    title: str
    description: Optional[str]
    reason: Optional[str]
    recommended_action: Optional[str]
    expected_start: Optional[datetime]
    expected_end: Optional[datetime]
    affected_population: Optional[int]
    data_source: DataSource
    created_at: datetime
    updated_at: datetime
    region: Optional[RegionResponse] = None

    model_config = {"from_attributes": True}


class CreateAlertRequest(BaseModel):
    region_id: UUID
    hazard_type: HazardType
    severity: AlertSeverity
    title: str
    description: Optional[str] = None
    reason: Optional[str] = None
    recommended_action: Optional[str] = None
    expected_start: Optional[datetime] = None
    expected_end: Optional[datetime] = None


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardKPI(BaseModel):
    label: str
    value: Any
    unit: Optional[str] = None
    trend: Optional[str] = None  # UP, DOWN, STABLE
    change: Optional[float] = None
    source: DataSource
    updated_at: datetime


class DashboardResponse(BaseModel):
    pralay_risk_index: float
    risk_level: RiskLevel
    active_alerts: int
    critical_alerts: int
    high_risk_zones: int
    population_at_risk: int
    rainfall_intensity: Optional[float]
    river_level_status: Optional[str]
    soil_saturation: Optional[float]
    flood_probability: Optional[float]
    landslide_probability: Optional[float]
    risk_breakdown: Dict[str, float]
    top_alerts: List[AlertResponse]
    high_risk_regions: List[RegionResponse]
    data_source: DataSource
    last_updated: datetime


# ── Simulation ────────────────────────────────────────────────────────────────

class SimulationRequest(BaseModel):
    region_id: UUID
    rainfall_multiplier: float = Field(1.0, ge=0.0, le=5.0)
    river_level_delta: float = Field(0.0, ge=-5.0, le=10.0)
    soil_moisture_delta: float = Field(0.0, ge=-50.0, le=50.0)
    name: Optional[str] = None


class SimulationResult(BaseModel):
    flood_probability: float
    landslide_probability: float
    overall_risk_score: float
    risk_level: RiskLevel
    flood_risk_change: float
    landslide_risk_change: float
    overall_change: float
    population_exposure: int
    infrastructure_impact: str
    evacuation_difficulty: str
    cascade_effects: List[str]
    disclaimer: str = "SIMULATION — NOT A REAL-WORLD FORECAST"


# ── Map ───────────────────────────────────────────────────────────────────────

class RiskZoneFeature(BaseModel):
    region_id: UUID
    region_name: str
    risk_level: RiskLevel
    overall_score: float
    flood_score: Optional[float]
    landslide_score: Optional[float]
    source: DataSource

    model_config = {"from_attributes": True}


# ── Evacuation ────────────────────────────────────────────────────────────────

class EvacuationRoute(BaseModel):
    route_id: str
    name: str
    distance_km: float
    estimated_time_min: int
    risk_level: RiskLevel
    risk_score: float
    is_recommended: bool
    waypoints: List[Dict[str, float]]
    blocked_segments: List[str]
    notes: str


class EvacuationPlanResponse(BaseModel):
    origin_region: str
    destination: str
    routes: List[EvacuationRoute]
    recommended_route: str
    disclaimer: str = "Route planning is a decision-support tool. Verify conditions with local authorities."


# ── Cascade ───────────────────────────────────────────────────────────────────

class CascadeNode(BaseModel):
    id: str
    label: str
    probability: float
    severity: RiskLevel
    description: str
    mitigation: str
    dependencies: List[str]


class CascadeResponse(BaseModel):
    region_id: UUID
    trigger: str
    nodes: List[CascadeNode]
    edges: List[Dict[str, str]]
    calculated_at: datetime
    source: DataSource
