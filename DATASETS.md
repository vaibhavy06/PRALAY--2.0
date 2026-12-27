# PRALAY Datasets

PRALAY currently ships **no real downloaded datasets**. All operational
data is generated in-code. This file documents exactly what exists.

## 1. Synthetic telemetry (`backend/app/services/demo_provider.py`)

Generated per-request with seasonal (IST) + Gaussian noise:

- Weather: rainfall 1h/3h/6h/24h/72h, temperature, humidity, pressure,
  wind, cloud cover, condition.
- River stage: water level vs warning/danger thresholds, flow rate, trend.
- Soil moisture %, derived flood/landslide probabilities, PRALAY Risk Index.

## 2. Pilot region metadata (same file, `PILOT_REGIONS`)

Hand-curated parameters for Rudraprayag, Kedarnath, Chamoli, Joshimath,
Uttarkashi: coordinates, mean elevation/slope, population, river name and
stage thresholds, historical flood/landslide frequencies.

## 3. Evacuation road network (`backend/app/services/evacuation_engine.py`)

Static graph: 19 nodes / 26 edges covering the Kedarnath–Mandakini corridor,
ridge relief route, Alaknanda/Chamoli links, and Uttarkashi–Rishikesh
(Gangotri Highway). Edge attributes: distance_km, speed_kmh, flood_hazard,
landslide_hazard, status, road name. Shelters: 5 hubs with capacity/occupancy.

## 4. Historical disaster archive (`backend/app/api/core_routes.py`)

Seeded historical events (Kedarnath 2013, Chamoli 2021, Joshimath 2020/2022,
Uttarkashi 2019) attributed to NDMA/ISRO/GSI, plus statewide monthly
rainfall climatology averages. Labelled `HISTORICAL`.

## 5. Village risk matrix (`GET /risk/villages`)

Hand-authored village-level vulnerability records for 7 settlements across
Rudraprayag/Chamoli/Uttarkashi.

## 6. ML training data (`ml/training/train.py`)

1000 synthetic samples (`np.random`, seed 42) with formula-derived labels —
used only to demonstrate the training/evaluation pipeline (ROC-AUC,
classification report). **Not real disaster data.**

## Planned real-data integrations (not implemented)

- IMD/CWC live telemetry, Sentinel-2/SAR soil moisture, GSI landslide atlas,
  OSM road network via Overpass/PostGIS, GDACS/Dartmouth flood records.
