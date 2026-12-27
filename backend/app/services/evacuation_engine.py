"""
PRALAY Risk-Aware Evacuation Routing Engine using NetworkX and Dijkstra.
Optimizes evacuation corridors balancing transit distance against hydrodynamic and slope failure hazards.
"""
from typing import Dict, Any, List, Optional, Tuple
import networkx as nx
from datetime import datetime, timezone
import math


# Road Network Node Definitions (Uttarakhand Pilot Network)
NODES = {
    "kedarnath": {"name": "Kedarnath", "lat": 30.7346, "lon": 79.0669, "elevation": 3583, "type": "origin"},
    "gaurikund": {"name": "Gaurikund", "lat": 30.6500, "lon": 79.0280, "elevation": 1982, "type": "transit"},
    "triyuginarayan": {"name": "Triyuginarayan Ridge", "lat": 30.6380, "lon": 78.9880, "elevation": 2200, "type": "transit_ridge"},
    "phata": {"name": "Phata", "lat": 30.5800, "lon": 79.0400, "elevation": 1500, "type": "transit"},
    "mansuna": {"name": "Mansuna High Shoulder", "lat": 30.5600, "lon": 79.0400, "elevation": 1780, "type": "transit_ridge"},
    "guptkashi": {"name": "Guptkashi", "lat": 30.5250, "lon": 79.0800, "elevation": 1319, "type": "transit"},
    "ukhimath": {"name": "Ukhimath Crest", "lat": 30.5180, "lon": 79.0980, "elevation": 1400, "type": "transit_ridge"},
    "kund": {"name": "Kund Bridge (Mandakini)", "lat": 30.4550, "lon": 79.0120, "elevation": 890, "type": "critical_bridge"},
    "agastyamuni": {"name": "Agastyamuni", "lat": 30.3950, "lon": 79.0320, "elevation": 800, "type": "shelter_hub"},
    "pokhari": {"name": "Pokhari Bypass", "lat": 30.3800, "lon": 79.0900, "elevation": 1250, "type": "transit_ridge"},
    "rudraprayag": {"name": "Rudraprayag Confluence", "lat": 30.2858, "lon": 78.9806, "elevation": 895, "type": "command_hub"},
    "gauchar": {"name": "Gauchar Airstrip", "lat": 30.2880, "lon": 79.1550, "elevation": 800, "type": "air_hub"},
    "chamoli": {"name": "Chamoli", "lat": 30.4087, "lon": 79.3303, "elevation": 1450, "type": "transit"},
    "joshimath": {"name": "Joshimath", "lat": 30.5576, "lon": 79.5664, "elevation": 1890, "type": "transit"},
    "karnaprayag": {"name": "Karnaprayag", "lat": 30.2600, "lon": 79.2200, "elevation": 860, "type": "transit"},
    "devprayag": {"name": "Devprayag Sangam", "lat": 30.1460, "lon": 78.5990, "elevation": 460, "type": "transit"},
    "uttarkashi": {"name": "Uttarkashi", "lat": 30.7268, "lon": 78.4354, "elevation": 1165, "type": "transit"},
    "rishikesh": {"name": "Rishikesh Base", "lat": 30.0869, "lon": 78.2676, "elevation": 372, "type": "safe_staging"},
    "dehradun": {"name": "Dehradun SEOC", "lat": 30.3165, "lon": 78.0322, "elevation": 450, "type": "terminal_safe"},
}

# Road Segments (Graph Edges)
EDGES = [
    # Valley Road Corridor (NH-107): Short, but riverbed flood & scour risk
    ("kedarnath", "gaurikund", {"distance_km": 16.0, "speed_kmh": 20, "flood_hazard": 0.45, "landslide_hazard": 0.75, "status": "CLEAR", "road": "Kedarnath Trek/Pony Road"}),
    ("gaurikund", "phata", {"distance_km": 14.0, "speed_kmh": 35, "flood_hazard": 0.60, "landslide_hazard": 0.65, "status": "CLEAR", "road": "NH-107 Upper"}),
    ("phata", "guptkashi", {"distance_km": 12.0, "speed_kmh": 40, "flood_hazard": 0.40, "landslide_hazard": 0.55, "status": "CLEAR", "road": "NH-107 Mid"}),
    ("guptkashi", "kund", {"distance_km": 8.0, "speed_kmh": 35, "flood_hazard": 0.70, "landslide_hazard": 0.60, "status": "CLEAR", "road": "NH-107 Scour Zone"}),
    ("kund", "agastyamuni", {"distance_km": 7.0, "speed_kmh": 30, "flood_hazard": 0.90, "landslide_hazard": 0.85, "status": "BLOCKED", "road": "Kund Bridge River Breach"}),
    ("agastyamuni", "rudraprayag", {"distance_km": 18.0, "speed_kmh": 50, "flood_hazard": 0.50, "landslide_hazard": 0.35, "status": "CLEAR", "road": "NH-107 Lower"}),

    # High-Altitude Alternative Ridge Relief Route B: Avoids Mandakini valley floor
    ("kedarnath", "triyuginarayan", {"distance_km": 19.5, "speed_kmh": 25, "flood_hazard": 0.10, "landslide_hazard": 0.35, "status": "CLEAR", "road": "Triyuginarayan Crest Trail"}),
    ("triyuginarayan", "mansuna", {"distance_km": 14.2, "speed_kmh": 35, "flood_hazard": 0.15, "landslide_hazard": 0.30, "status": "CLEAR", "road": "Mansuna High Link"}),
    ("mansuna", "ukhimath", {"distance_km": 11.0, "speed_kmh": 40, "flood_hazard": 0.15, "landslide_hazard": 0.25, "status": "CLEAR", "road": "Ukhimath Shoulder"}),
    ("ukhimath", "pokhari", {"distance_km": 21.0, "speed_kmh": 45, "flood_hazard": 0.20, "landslide_hazard": 0.25, "status": "CLEAR", "road": "Maniyawala High Pass"}),
    ("pokhari", "rudraprayag", {"distance_km": 24.5, "speed_kmh": 45, "flood_hazard": 0.20, "landslide_hazard": 0.20, "status": "CLEAR", "road": "Pokhari-Rudraprayag Bypass"}),

    # Alaknanda / Chamoli Links
    ("ukhimath", "chamoli", {"distance_km": 38.0, "speed_kmh": 40, "flood_hazard": 0.35, "landslide_hazard": 0.40, "status": "CLEAR", "road": "Mandal-Chopta Road"}),
    ("chamoli", "karnaprayag", {"distance_km": 31.0, "speed_kmh": 50, "flood_hazard": 0.40, "landslide_hazard": 0.35, "status": "CLEAR", "road": "NH-07 (Alaknanda)"}),
    ("karnaprayag", "gauchar", {"distance_km": 12.0, "speed_kmh": 50, "flood_hazard": 0.25, "landslide_hazard": 0.20, "status": "CLEAR", "road": "NH-07 Lower"}),
    ("gauchar", "rudraprayag", {"distance_km": 22.0, "speed_kmh": 55, "flood_hazard": 0.30, "landslide_hazard": 0.25, "status": "CLEAR", "road": "NH-07 Corridor"}),
    ("joshimath", "chamoli", {"distance_km": 49.0, "speed_kmh": 35, "flood_hazard": 0.50, "landslide_hazard": 0.75, "status": "CLEAR", "road": "NH-07 Upper"}),

    # Downstream to State Emergency Command (Dehradun)
    ("rudraprayag", "devprayag", {"distance_km": 68.0, "speed_kmh": 50, "flood_hazard": 0.30, "landslide_hazard": 0.35, "status": "CLEAR", "road": "NH-07 National Arterial"}),
    ("devprayag", "rishikesh", {"distance_km": 72.0, "speed_kmh": 55, "flood_hazard": 0.20, "landslide_hazard": 0.30, "status": "CLEAR", "road": "NH-07 Foothills"}),
    ("rishikesh", "dehradun", {"distance_km": 45.0, "speed_kmh": 65, "flood_hazard": 0.10, "landslide_hazard": 0.05, "status": "CLEAR", "road": "NH-34 Expressway"}),
    ("uttarkashi", "rishikesh", {"distance_km": 95.0, "speed_kmh": 45, "flood_hazard": 0.35, "landslide_hazard": 0.45, "status": "CLEAR", "road": "Gangotri Highway (NH-108)"}),
]

# Designated Shelters
SHELTERS_DATA = [
    {"id": "sh_rudra", "name": "Rudraprayag Government Polytechnic Shelter", "node": "rudraprayag", "capacity": 600, "occupied": 180, "medical": "Full Trauma ICU", "contact": "+91 1364 233211"},
    {"id": "sh_gauri", "name": "Gaurikund Pilgrim Base Emergency Shelter", "node": "gaurikund", "capacity": 1200, "occupied": 720, "medical": "First Aid & Oxygen", "contact": "+91 1364 267341"},
    {"id": "sh_agastya", "name": "Agastyamuni Sports Complex Relief Hub", "node": "agastyamuni", "capacity": 1500, "occupied": 420, "medical": "Field Hospital", "contact": "+91 1364 256102"},
    {"id": "sh_gupt", "name": "Guptkashi Helipad Transit Camp", "node": "guptkashi", "capacity": 400, "occupied": 110, "medical": "Triage & Helipad", "contact": "+91 1364 268299"},
    {"id": "sh_gauchar", "name": "Gauchar Airstrip Disaster Relief Logistics Base", "node": "gauchar", "capacity": 2500, "occupied": 310, "medical": "Armed Forces Command", "contact": "+91 1363 240188"},
]


class EvacuationEngine:
    def __init__(self):
        self.graph = nx.Graph()
        self._build_network()

    def _build_network(self):
        for node_id, attrs in NODES.items():
            self.graph.add_node(node_id, **attrs)

        for u, v, attrs in EDGES:
            self.graph.add_edge(u, v, **attrs)

    def plan_evacuation(
        self,
        origin: str = "kedarnath",
        destination: str = "rudraprayag",
        hazard_penalty: float = 3.5,
        avoid_blocked: bool = True
    ) -> Dict[str, Any]:
        """
        Calculates optimal evacuation routes using risk-aware Dijkstra.
        """
        origin = (origin or "").lower().strip()
        destination = (destination or "").lower().strip()

        if origin not in self.graph:
            raise ValueError(f"Unknown origin '{origin}'. Valid nodes: {sorted(self.graph.nodes)}")
        if destination not in self.graph:
            raise ValueError(f"Unknown destination '{destination}'. Valid nodes: {sorted(self.graph.nodes)}")
        if origin == destination:
            raise ValueError("Origin and destination must be different locations")
        if hazard_penalty < 0:
            hazard_penalty = 0.0

        # 1. Compute Safe Route (Risk-Weighted Dijkstra)
        safe_graph = self.graph.copy()
        blocked = [(u, v) for u, v, d in safe_graph.edges(data=True)
                   if avoid_blocked and d.get("status") == "BLOCKED"]
        safe_graph.remove_edges_from(blocked)
        for u, v, d in safe_graph.edges(data=True):
            dist = d["distance_km"]
            hazard_factor = 1.0 + hazard_penalty * (d["flood_hazard"] * 1.5 + d["landslide_hazard"] * 2.0)
            d["weight"] = dist * hazard_factor

        try:
            safe_path = nx.dijkstra_path(safe_graph, origin, destination, weight="weight")
        except nx.NetworkXNoPath:
            raise ValueError(
                f"No viable evacuation route from '{origin}' to '{destination}' "
                f"under current road-block constraints. Try a different destination or set avoid_blocked=false."
            )

        # 2. Compute Direct Path (Standard Distance-Only Dijkstra)
        dist_graph = self.graph.copy()
        for u, v, d in dist_graph.edges(data=True):
            d["weight"] = d["distance_km"]

        try:
            direct_path = nx.dijkstra_path(dist_graph, origin, destination, weight="weight")
        except nx.NetworkXNoPath:
            direct_path = safe_path

        # Derive route naming from the actual path composition
        safe_uses_ridge = any(NODES.get(n, {}).get("type") == "transit_ridge" for n in safe_path)
        direct_uses_ridge = any(NODES.get(n, {}).get("type") == "transit_ridge" for n in direct_path)
        safe_name = (
            "High-Altitude Ridge Relief Corridor" if safe_uses_ridge and not direct_uses_ridge
            else "Risk-Optimized Evacuation Corridor" if safe_path != direct_path
            else "Shortest Available Corridor"
        )
        direct_name = (
            "National Highway Arterial (Valley Route)" if not direct_uses_ridge
            else "Direct Corridor (Shares ridge segments)"
        )

        # Helper to construct detailed route telemetry
        def build_route_details(path: List[str], route_id: str, name: str, is_recommended: bool, route_type: str):
            waypoints = []
            total_dist = 0.0
            total_time_min = 0.0
            max_flood = 0.0
            max_landslide = 0.0
            bottlenecks = []

            for i, node_id in enumerate(path):
                n_attrs = NODES.get(node_id, {})
                waypoints.append({
                    "node_id": node_id,
                    "name": n_attrs.get("name", node_id),
                    "lat": n_attrs.get("lat", 30.5),
                    "lon": n_attrs.get("lon", 79.0),
                    "elevation": n_attrs.get("elevation", 1000),
                })

                if i < len(path) - 1:
                    u, v = path[i], path[i + 1]
                    edge = self.graph.get_edge_data(u, v) or {}
                    dist = edge.get("distance_km", 10.0)
                    speed = edge.get("speed_kmh", 40.0)
                    total_dist += dist
                    total_time_min += (dist / speed) * 60
                    f_h = edge.get("flood_hazard", 0.1)
                    l_h = edge.get("landslide_hazard", 0.1)
                    max_flood = max(max_flood, f_h)
                    max_landslide = max(max_landslide, l_h)

                    if edge.get("status") == "BLOCKED":
                        bottlenecks.append(f"{edge.get('road', 'Road')} (BLOCKED)")
                    elif f_h > 0.6 or l_h > 0.6:
                        bottlenecks.append(f"{edge.get('road', 'Road')} (Severe hazard exposure)")

            # Risk calculation
            composite_risk = round((max_flood * 0.45 + max_landslide * 0.55) * 100, 1)
            risk_level = "CRITICAL" if composite_risk > 75 else "HIGH" if composite_risk > 55 else "MODERATE" if composite_risk > 30 else "LOW"

            return {
                "route_id": route_id,
                "name": name,
                "type": route_type,
                "is_recommended": is_recommended,
                "distance_km": round(total_dist, 1),
                "estimated_time_min": int(total_time_min),
                "risk_level": risk_level,
                "risk_score": composite_risk,
                "max_flood_exposure": round(max_flood, 2),
                "max_landslide_exposure": round(max_landslide, 2),
                "bottlenecks": bottlenecks,
                "path_nodes": path,
                "waypoints": waypoints,
                "coordinates": [[w["lat"], w["lon"]] for w in waypoints],
            }

        route_safe = build_route_details(
            safe_path,
            "route_risk_optimized",
            safe_name,
            True,
            "RISK_OPTIMIZED"
        )

        route_direct = build_route_details(
            direct_path,
            "route_shortest",
            direct_name,
            False,
            "SHORTEST_DISTANCE"
        )

        # Aerial route (only meaningful for the Kedarnath high-altitude origin)
        routes_list = [route_safe, route_direct]
        if origin == "kedarnath":
            route_air = {
                "route_id": "route_aerial_lifeline",
                "name": "Air Evacuation Corridor (Kedarnath - Gauchar Airstrip)",
                "type": "AERIAL",
                "is_recommended": False,
                "distance_km": 65.0,
                "estimated_time_min": 25,
                "risk_level": "LOW",
                "risk_score": 18.0,
                "max_flood_exposure": 0.05,
                "max_landslide_exposure": 0.05,
                "bottlenecks": ["Weather dependent (Cloud ceiling > 1,800m required)"],
                "path_nodes": ["kedarnath", "gaurikund", "guptkashi", "gauchar"],
                "waypoints": [
                    {"name": "Kedarnath Helipad", "lat": 30.7346, "lon": 79.0669},
                    {"name": "Gaurikund Helipad", "lat": 30.6500, "lon": 79.0280},
                    {"name": "Guptkashi Helipad", "lat": 30.5250, "lon": 79.0800},
                    {"name": "Gauchar Airstrip", "lat": 30.2880, "lon": 79.1550},
                ],
                "coordinates": [
                    [30.7346, 79.0669],
                    [30.6500, 79.0280],
                    [30.5250, 79.0800],
                    [30.2880, 79.1550],
                ],
            }
            routes_list.append(route_air)

        # Available shelters en route with real capacity allocation
        available_shelters = []
        total_capacity = 0
        total_occupied = 0

        for sh in SHELTERS_DATA:
            available_beds = max(0, sh["capacity"] - sh["occupied"])
            total_capacity += sh["capacity"]
            total_occupied += sh["occupied"]
            available_shelters.append({
                **sh,
                "available_beds": available_beds,
                "occupancy_rate_pct": round((sh["occupied"] / sh["capacity"]) * 100, 1),
            })

        return {
            "origin": NODES.get(origin, {}).get("name", origin),
            "destination": NODES.get(destination, {}).get("name", destination),
            "routes": routes_list,
            "recommended_route": route_safe["route_id"],
            "shelters": available_shelters,
            "total_shelter_capacity": total_capacity,
            "total_shelter_occupied": total_occupied,
            "total_available_beds": total_capacity - total_occupied,
            "algorithm": f"NetworkX Risk-Penalized Dijkstra (Safety Cost = Distance × (1 + {hazard_penalty} × Hazard_Factor), blocked edges excluded={avoid_blocked})",
            "calculated_at": datetime.now(timezone.utc).isoformat(),
            "disclaimer": "PRALAY Evacuation Planner is a decision-support system. Routes must be verified with District Disaster Management Authorities (DDMA) and SDRF.",
        }


evacuation_engine = EvacuationEngine()
