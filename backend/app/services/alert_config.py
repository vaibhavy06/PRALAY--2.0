"""PRALAY Alert Threshold Configuration.

Centralized, runtime-adjustable thresholds used by alert generation
(/alerts, /dashboard) and exposed to admins via /admin/thresholds.
"""
from typing import Dict

DEFAULT_THRESHOLDS: Dict[str, float] = {
    "flood_watch": 0.55,
    "flood_warning": 0.75,
    "flood_critical": 0.85,
    "landslide_watch": 0.50,
    "landslide_warning": 0.70,
    "landslide_critical": 0.82,
    "rainfall_advisory_24h_mm": 100,
    "river_warning_fraction": 0.8,
    "soil_moisture_elevated": 75,
}

# Runtime overrides (admin-adjustable, not persisted across restarts)
_thresholds: Dict[str, float] = dict(DEFAULT_THRESHOLDS)


def get_thresholds() -> Dict[str, float]:
    return dict(_thresholds)


def update_thresholds(updates: Dict[str, float]) -> Dict[str, float]:
    """Apply partial threshold updates. Returns the new full config."""
    for key, value in updates.items():
        if key in _thresholds:
            _thresholds[key] = float(value)
    return dict(_thresholds)


def reset_thresholds() -> Dict[str, float]:
    _thresholds.update(DEFAULT_THRESHOLDS)
    return dict(_thresholds)
