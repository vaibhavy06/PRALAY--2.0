"""PRALAY SQLAlchemy Models."""
import enum
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean, Column, DateTime, Enum, Float, ForeignKey,
    Integer, String, Text, JSON, Index, UniqueConstraint,
    Numeric
)
from sqlalchemy.types import TypeDecorator, CHAR

# Cross-platform UUID type (PostgreSQL + SQLite)
class GUID(TypeDecorator):
    """Platform-independent GUID/UUID type."""
    impl = CHAR(36)
    cache_ok = True

    def __init__(self, as_uuid=True, *args, **kwargs):
        self.as_uuid = as_uuid
        super().__init__(36)

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        if self.as_uuid:
            if isinstance(value, uuid.UUID):
                return value
            return uuid.UUID(str(value))
        return str(value)

UUID = GUID

# Cross-platform Geometry type (PostGIS + SQLite fallback)
try:
    from geoalchemy2 import Geometry
except ImportError:
    class Geometry(String):
        def __init__(self, *args, **kwargs):
            super().__init__(255)

from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


# ── Enums ─────────────────────────────────────────────────────────────────────

class UserRole(str, enum.Enum):
    PUBLIC = "PUBLIC"
    USER = "USER"
    ANALYST = "ANALYST"
    AUTHORITY = "AUTHORITY"
    ADMIN = "ADMIN"


class RiskLevel(str, enum.Enum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    ELEVATED = "ELEVATED"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class AlertSeverity(str, enum.Enum):
    INFO = "INFO"
    ADVISORY = "ADVISORY"
    WATCH = "WATCH"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"


class AlertStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    RESOLVED = "RESOLVED"
    EXPIRED = "EXPIRED"


class HazardType(str, enum.Enum):
    FLOOD = "FLOOD"
    LANDSLIDE = "LANDSLIDE"
    CLOUDBURST = "CLOUDBURST"
    EXTREME_RAINFALL = "EXTREME_RAINFALL"
    EARTHQUAKE = "EARTHQUAKE"
    FOREST_FIRE = "FOREST_FIRE"
    AVALANCHE = "AVALANCHE"
    GLOF = "GLOF"
    DROUGHT = "DROUGHT"
    HEATWAVE = "HEATWAVE"


class DataSource(str, enum.Enum):
    LIVE = "LIVE"
    FORECAST = "FORECAST"
    HISTORICAL = "HISTORICAL"
    SIMULATED = "SIMULATED"
    DEMO = "DEMO"
    STALE = "STALE"


# ── User ──────────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    full_name = Column(String(255))
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.USER, nullable=False)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    phone = Column(String(20))
    organization = Column(String(255))
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    last_login = Column(DateTime(timezone=True))
    deleted_at = Column(DateTime(timezone=True))  # soft delete

    alerts = relationship("Alert", back_populates="created_by_user")
    audit_logs = relationship("AuditLog", back_populates="user")


# ── Region ────────────────────────────────────────────────────────────────────

class Region(Base):
    __tablename__ = "regions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False, index=True)
    name_local = Column(String(255))
    code = Column(String(50), unique=True, nullable=False)
    region_type = Column(String(50))  # district, tehsil, village, basin
    parent_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"))
    state = Column(String(100), default="Uttarakhand")
    country = Column(String(100), default="India")
    geometry = Column(Geometry("MULTIPOLYGON", srid=4326))
    centroid = Column(Geometry("POINT", srid=4326))
    area_sq_km = Column(Float)
    elevation_min = Column(Float)
    elevation_max = Column(Float)
    elevation_mean = Column(Float)
    population = Column(Integer)
    population_density = Column(Float)
    is_active = Column(Boolean, default=True)
    metadata_ = Column("metadata", JSON, default={})
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    parent = relationship("Region", remote_side=[id])
    risk_scores = relationship("RegionRiskScore", back_populates="region")
    weather_observations = relationship("WeatherObservation", back_populates="region")
    river_observations = relationship("RiverObservation", back_populates="region")
    alerts = relationship("Alert", back_populates="region")
    infrastructure = relationship("Infrastructure", back_populates="region")

    __table_args__ = (
        Index("idx_regions_geometry", "geometry", postgresql_using="gist"),
    )


# ── Location ──────────────────────────────────────────────────────────────────

class Location(Base):
    __tablename__ = "locations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    location_type = Column(String(50))  # village, town, landmark
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"))
    geometry = Column(Geometry("POINT", srid=4326))
    elevation = Column(Float)
    population = Column(Integer)
    is_active = Column(Boolean, default=True)
    metadata_ = Column("metadata", JSON, default={})
    created_at = Column(DateTime(timezone=True), default=utcnow)

    region = relationship("Region")


# ── Weather Observation ───────────────────────────────────────────────────────

class WeatherObservation(Base):
    __tablename__ = "weather_observations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    observed_at = Column(DateTime(timezone=True), nullable=False, index=True)
    source = Column(Enum(DataSource), default=DataSource.DEMO)
    provider = Column(String(100))  # openweathermap, demo, etc.
    rainfall_1h = Column(Float)     # mm
    rainfall_3h = Column(Float)
    rainfall_6h = Column(Float)
    rainfall_24h = Column(Float)
    rainfall_72h = Column(Float)
    temperature = Column(Float)     # Celsius
    humidity = Column(Float)        # %
    pressure = Column(Float)        # hPa
    wind_speed = Column(Float)      # m/s
    wind_direction = Column(Float)  # degrees
    cloud_cover = Column(Float)     # %
    visibility = Column(Float)      # km
    weather_condition = Column(String(100))
    confidence = Column(Float, default=1.0)
    raw_data = Column(JSON)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    region = relationship("Region", back_populates="weather_observations")

    __table_args__ = (
        Index("idx_weather_region_time", "region_id", "observed_at"),
    )


# ── River Observation ─────────────────────────────────────────────────────────

class RiverObservation(Base):
    __tablename__ = "river_observations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    river_name = Column(String(255), nullable=False)
    observed_at = Column(DateTime(timezone=True), nullable=False, index=True)
    source = Column(Enum(DataSource), default=DataSource.DEMO)
    provider = Column(String(100))
    water_level = Column(Float)           # meters
    water_level_change_1h = Column(Float) # meters/hour (positive=rising)
    flow_rate = Column(Float)             # cumecs
    warning_level = Column(Float)         # meters
    danger_level = Column(Float)          # meters
    normal_level = Column(Float)          # meters (historical baseline)
    trend = Column(String(50))            # RISING, FALLING, STABLE, RISING_RAPIDLY
    is_above_warning = Column(Boolean, default=False)
    is_above_danger = Column(Boolean, default=False)
    confidence = Column(Float, default=1.0)
    raw_data = Column(JSON)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    region = relationship("Region", back_populates="river_observations")

    __table_args__ = (
        Index("idx_river_region_time", "region_id", "observed_at"),
    )


# ── Hazard Prediction ─────────────────────────────────────────────────────────

class HazardPrediction(Base):
    __tablename__ = "hazard_predictions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    hazard_type = Column(Enum(HazardType), nullable=False)
    predicted_at = Column(DateTime(timezone=True), default=utcnow)
    prediction_horizon_hours = Column(Integer, default=6)
    probability = Column(Float, nullable=False)  # 0.0–1.0
    risk_level = Column(Enum(RiskLevel), nullable=False)
    confidence = Column(Float)
    model_version = Column(String(50))
    model_name = Column(String(100))
    input_features = Column(JSON)   # features used for prediction
    shap_values = Column(JSON)      # SHAP explanation
    feature_importance = Column(JSON)
    contributing_factors = Column(JSON)  # human-readable explanations
    is_current = Column(Boolean, default=True, index=True)
    source = Column(Enum(DataSource), default=DataSource.SIMULATED)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    region = relationship("Region")
    risk_scores = relationship("RegionRiskScore", back_populates="flood_prediction",
                               foreign_keys="RegionRiskScore.flood_prediction_id")

    __table_args__ = (
        Index("idx_hazard_region_type_current", "region_id", "hazard_type", "is_current"),
    )


# ── Region Risk Score ─────────────────────────────────────────────────────────

class RegionRiskScore(Base):
    __tablename__ = "risk_scores"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    calculated_at = Column(DateTime(timezone=True), default=utcnow)
    overall_score = Column(Float, nullable=False)   # 0–100
    risk_level = Column(Enum(RiskLevel), nullable=False)
    flood_score = Column(Float)
    landslide_score = Column(Float)
    rainfall_score = Column(Float)
    river_score = Column(Float)
    infrastructure_score = Column(Float)
    exposure_score = Column(Float)
    cascade_factor = Column(Float, default=1.0)
    flood_prediction_id = Column(UUID(as_uuid=True), ForeignKey("hazard_predictions.id"))
    landslide_prediction_id = Column(UUID(as_uuid=True), ForeignKey("hazard_predictions.id"))
    population_at_risk = Column(Integer)
    is_current = Column(Boolean, default=True, index=True)
    source = Column(Enum(DataSource), default=DataSource.SIMULATED)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    region = relationship("Region", back_populates="risk_scores")
    flood_prediction = relationship(
        "HazardPrediction",
        foreign_keys=[flood_prediction_id],
        back_populates="risk_scores"
    )
    landslide_prediction = relationship(
        "HazardPrediction",
        foreign_keys=[landslide_prediction_id]
    )

    __table_args__ = (
        Index("idx_risk_region_current", "region_id", "is_current"),
    )


# ── Alert ─────────────────────────────────────────────────────────────────────

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    hazard_type = Column(Enum(HazardType), nullable=False)
    severity = Column(Enum(AlertSeverity), nullable=False, index=True)
    status = Column(Enum(AlertStatus), default=AlertStatus.ACTIVE, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text)
    reason = Column(Text)
    recommended_action = Column(Text)
    expected_start = Column(DateTime(timezone=True))
    expected_end = Column(DateTime(timezone=True))
    affected_population = Column(Integer)
    data_source = Column(Enum(DataSource), default=DataSource.SIMULATED)
    trigger_rule = Column(String(255))
    created_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    acknowledged_at = Column(DateTime(timezone=True))
    resolved_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    region = relationship("Region", back_populates="alerts")
    created_by_user = relationship("User", back_populates="alerts")


# ── Infrastructure ────────────────────────────────────────────────────────────

class Infrastructure(Base):
    __tablename__ = "infrastructure"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    infra_type = Column(String(50))  # bridge, road, hospital, shelter, dam
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    geometry = Column(Geometry("GEOMETRY", srid=4326))
    capacity = Column(Integer)
    vulnerability_score = Column(Float)  # 0–100
    is_operational = Column(Boolean, default=True)
    elevation = Column(Float)
    metadata_ = Column("metadata", JSON, default={})
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    region = relationship("Region", back_populates="infrastructure")

    __table_args__ = (
        Index("idx_infra_geometry", "geometry", postgresql_using="gist"),
    )


# ── Disaster Event ────────────────────────────────────────────────────────────

class DisasterEvent(Base):
    __tablename__ = "disaster_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    hazard_type = Column(Enum(HazardType), nullable=False)
    name = Column(String(255))
    description = Column(Text)
    started_at = Column(DateTime(timezone=True), nullable=False)
    ended_at = Column(DateTime(timezone=True))
    severity = Column(Enum(RiskLevel))
    deaths = Column(Integer, default=0)
    injured = Column(Integer, default=0)
    displaced = Column(Integer, default=0)
    affected_population = Column(Integer, default=0)
    infrastructure_damage_crore = Column(Float)
    rainfall_total_mm = Column(Float)
    peak_river_level = Column(Float)
    source = Column(String(255))
    is_verified = Column(Boolean, default=False)
    metadata_ = Column("metadata", JSON, default={})
    created_at = Column(DateTime(timezone=True), default=utcnow)

    region = relationship("Region")


# ── Simulation Run ────────────────────────────────────────────────────────────

class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_id = Column(UUID(as_uuid=True), ForeignKey("regions.id"), index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    name = Column(String(255))
    parameters = Column(JSON)      # input parameters
    results = Column(JSON)         # output results
    status = Column(String(50), default="PENDING")  # PENDING, RUNNING, COMPLETE, FAILED
    created_at = Column(DateTime(timezone=True), default=utcnow)
    completed_at = Column(DateTime(timezone=True))

    region = relationship("Region")


# ── Audit Log ─────────────────────────────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    action = Column(String(255), nullable=False)
    resource_type = Column(String(100))
    resource_id = Column(String(255))
    ip_address = Column(String(50))
    user_agent = Column(String(500))
    details = Column(JSON)
    created_at = Column(DateTime(timezone=True), default=utcnow, index=True)

    user = relationship("User", back_populates="audit_logs")


# ── Model Version ─────────────────────────────────────────────────────────────

class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_name = Column(String(100), nullable=False)
    hazard_type = Column(Enum(HazardType), nullable=False)
    version = Column(String(50), nullable=False)
    algorithm = Column(String(100))
    training_dataset = Column(String(255))
    features = Column(JSON)
    hyperparameters = Column(JSON)
    metrics = Column(JSON)  # precision, recall, f1, roc_auc, etc.
    training_timestamp = Column(DateTime(timezone=True))
    is_active = Column(Boolean, default=False)
    model_path = Column(String(500))
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    __table_args__ = (
        UniqueConstraint("model_name", "version", name="uq_model_version"),
    )
