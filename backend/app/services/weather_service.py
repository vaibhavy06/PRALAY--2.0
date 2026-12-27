"""PRALAY Weather Service — OpenWeatherMap + Demo fallback."""
import httpx
import structlog
from datetime import datetime, timezone
from typing import Optional, Dict, Any

from app.core.config import settings
from app.services.demo_provider import generate_weather, PILOT_REGIONS

logger = structlog.get_logger(__name__)

# Uttarakhand pilot coordinates for API queries
REGION_COORDS = {r: (PILOT_REGIONS[r]["lat"], PILOT_REGIONS[r]["lon"]) for r in PILOT_REGIONS}


class WeatherService:
    def __init__(self):
        self.owm_key = settings.OPENWEATHER_API_KEY
        self.timeout = httpx.Timeout(10.0)

    async def fetch_openweathermap(self, lat: float, lon: float) -> Optional[Dict[str, Any]]:
        """Fetch current weather from OpenWeatherMap."""
        if not self.owm_key:
            return None
        url = "https://api.openweathermap.org/data/2.5/weather"
        params = {"lat": lat, "lon": lon, "appid": self.owm_key, "units": "metric"}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                data = resp.json()
                rain = data.get("rain", {})
                return {
                    "rainfall_1h": rain.get("1h", 0.0),
                    "rainfall_3h": rain.get("3h", 0.0),
                    "rainfall_6h": rain.get("3h", 0.0) * 2,  # approx
                    "rainfall_24h": rain.get("1h", 0.0) * 18,  # rough estimate
                    "rainfall_72h": rain.get("1h", 0.0) * 50,
                    "temperature": data["main"]["temp"],
                    "humidity": data["main"]["humidity"],
                    "pressure": data["main"]["pressure"],
                    "wind_speed": data.get("wind", {}).get("speed", 0),
                    "wind_direction": data.get("wind", {}).get("deg", 0),
                    "cloud_cover": data.get("clouds", {}).get("all", 0),
                    "weather_condition": data["weather"][0]["description"].title() if data.get("weather") else None,
                    "source": "LIVE",
                    "provider": "openweathermap",
                    "raw_data": data,
                }
        except Exception as e:
            logger.warning("openweathermap_fetch_failed", error=str(e), lat=lat, lon=lon)
            return None

    async def get_weather(self, region_code: str) -> Dict[str, Any]:
        """Get weather for a region, with demo fallback."""
        coords = REGION_COORDS.get(region_code)

        # Try live API first
        if coords and self.owm_key:
            live = await self.fetch_openweathermap(coords[0], coords[1])
            if live:
                live["source"] = "LIVE"
                live["observed_at"] = datetime.now(timezone.utc).isoformat()
                return live

        # Demo fallback
        logger.info("using_demo_weather", region=region_code,
                    reason="No API key" if not self.owm_key else "API unavailable")
        demo = generate_weather(region_code)
        demo["source"] = "DEMO"
        demo["provider"] = "pralay-demo"
        demo["observed_at"] = datetime.now(timezone.utc).isoformat()
        return demo


weather_service = WeatherService()
