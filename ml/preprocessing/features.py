"""
PRALAY Machine Learning Feature Engineering Pipeline.
Transforms raw environmental sensor, hydrological, and geospatial telemetry
into standardized feature vectors for flood and landslide hazard susceptibility models.
"""
from typing import Dict, Any, List
import numpy as np


FEATURE_NAMES = [
    "rainfall_1h",          # Short-term cloudburst intensity (mm/h)
    "rainfall_24h",         # Cumulative daily rainfall (mm)
    "rainfall_72h",         # Antecedent rainfall accumulation (mm)
    "soil_moisture_pct",    # Saturation percentage (0-100)
    "river_stage_ratio",    # Current water level / Danger level (e.g. 1.05 = flooded)
    "terrain_slope_deg",    # Mean terrain slope gradient (degrees)
    "elevation_msl",        # Elevation above mean sea level (meters)
    "geological_fault_idx", # Proximity to Main Central Thrust (MCT) / shear fault (0-1)
    "historical_freq_idx",  # Historical disaster recurrence rate per decade
]


def extract_features(data: Dict[str, Any]) -> np.ndarray:
    """
    Extracts and normalizes features into a 1D numpy array.
    """
    rainfall_1h = float(data.get("rainfall_1h", 15.0))
    rainfall_24h = float(data.get("rainfall_24h", 65.0))
    rainfall_72h = float(data.get("rainfall_72h", 120.0))
    soil_moisture = float(data.get("soil_moisture", 60.0))
    
    # Calculate river stage ratio
    water_level = float(data.get("river_level", 620.0))
    danger_level = float(data.get("river_danger", 623.5))
    river_stage_ratio = water_level / danger_level if danger_level > 0 else 0.8
    
    slope = float(data.get("slope", 35.0))
    elevation = float(data.get("elevation", 1500.0))
    fault_idx = float(data.get("fault_index", 0.65))
    hist_freq = float(data.get("historical_freq", 0.4))

    return np.array([
        rainfall_1h,
        rainfall_24h,
        rainfall_72h,
        soil_moisture,
        river_stage_ratio,
        slope,
        elevation,
        fault_idx,
        hist_freq,
    ], dtype=np.float32)


def get_feature_dictionary(vec: np.ndarray) -> Dict[str, float]:
    """Converts a feature vector back to a dictionary with human-readable keys."""
    return {name: float(val) for name, val in zip(FEATURE_NAMES, vec)}
