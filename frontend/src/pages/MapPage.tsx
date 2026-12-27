import { useState, useEffect, useRef } from 'react'
import L from 'leaflet'
import { getBasemapUrl } from '../utils/mapTiles'
import {
  Layers, ShieldAlert, Route, Radio, Compass, Maximize2,
  AlertTriangle
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { regionsApi, mapsApi } from '../services/api'
import { useNavigate } from 'react-router-dom'

interface RegionPoint {
  code: string
  name: string
  lat: number
  lon: number
  riskLevel: 'CRITICAL' | 'HIGH' | 'ELEVATED' | 'MODERATE' | 'LOW'
  score: number
  floodProb: number
  landslideProb: number
  elevation: number
  river: string
  population: number
  rainfall24h: number
  warningText: string
}

const REGION_POINTS: RegionPoint[] = [
  {
    code: 'rudraprayag',
    name: 'Rudraprayag',
    lat: 30.2858,
    lon: 78.9806,
    riskLevel: 'CRITICAL',
    score: 82.5,
    floodProb: 0.84,
    landslideProb: 0.79,
    elevation: 895,
    river: 'Mandakini & Alaknanda',
    population: 242000,
    rainfall24h: 124.5,
    warningText: 'Extreme flash flood wave warning at confluence zone; severe riverbank cutting active.',
  },
  {
    code: 'kedarnath',
    name: 'Kedarnath Valley',
    lat: 30.7346,
    lon: 79.0669,
    riskLevel: 'HIGH',
    score: 74.0,
    floodProb: 0.72,
    landslideProb: 0.86,
    elevation: 3583,
    river: 'Mandakini',
    population: 32000,
    rainfall24h: 142.0,
    warningText: 'High glacial moraine lake hydrostatic pressure; debris flow risk on pilgrim trail.',
  },
  {
    code: 'chamoli',
    name: 'Chamoli',
    lat: 30.4087,
    lon: 79.3303,
    riskLevel: 'HIGH',
    score: 61.2,
    floodProb: 0.65,
    landslideProb: 0.68,
    elevation: 1450,
    river: 'Alaknanda',
    population: 391000,
    rainfall24h: 88.0,
    warningText: 'Alaknanda flowing above danger mark (HFL 1,024.2m). Low-lying ghats submerged.',
  },
  {
    code: 'joshimath',
    name: 'Joshimath',
    lat: 30.5576,
    lon: 79.5664,
    riskLevel: 'ELEVATED',
    score: 58.0,
    floodProb: 0.45,
    landslideProb: 0.78,
    elevation: 1890,
    river: 'Dhauliganga',
    population: 18500,
    rainfall24h: 62.0,
    warningText: 'Ground subsidence cracks monitoring active in Sunil and Manohar Bagh wards.',
  },
  {
    code: 'uttarkashi',
    name: 'Uttarkashi',
    lat: 30.7268,
    lon: 78.4354,
    riskLevel: 'MODERATE',
    score: 43.8,
    floodProb: 0.38,
    landslideProb: 0.42,
    elevation: 1158,
    river: 'Bhagirathi',
    population: 330000,
    rainfall24h: 45.0,
    warningText: 'Bhagirathi river reservoir buffer operating normally. Monsoon rainfall elevated.',
  },
]

const COLOR_MAP = {
  CRITICAL: '#ef4444',
  HIGH: '#f97316',
  ELEVATED: '#eab308',
  MODERATE: '#22c55e',
  LOW: '#3b82f6',
}

// CWC Real-Time River Gauges
const RIVER_GAUGES = [
  { name: 'Rudraprayag CWC Gauge', river: 'Mandakini', lat: 30.288, lon: 78.983, level: '624.8 m', dangerLevel: '623.5 m', status: 'CRITICAL', discharge: '1,450 m³/s' },
  { name: 'Kund Bridge Gauge', river: 'Mandakini', lat: 30.455, lon: 79.012, level: '892.4 m', dangerLevel: '891.0 m', status: 'HIGH', discharge: '980 m³/s' },
  { name: 'Chamoli Alaknanda Gauge', river: 'Alaknanda', lat: 30.412, lon: 79.335, level: '1025.1 m', dangerLevel: '1024.0 m', status: 'HIGH', discharge: '2,100 m³/s' },
  { name: 'Devprayag Sangam Gauge', river: 'Ganga', lat: 30.146, lon: 78.599, level: '462.0 m', dangerLevel: '463.0 m', status: 'MODERATE', discharge: '3,800 m³/s' },
]

// Landslide Hotspot Slopes
const LANDSLIDE_SLOPES = [
  { name: 'Sirobagarh Chronic Slide (NH-58)', lat: 30.220, lon: 78.890, slope: '52°', saturation: '92%', status: 'HIGH RISK' },
  { name: 'Lambagarh Active Debris Corridor', lat: 30.640, lon: 79.510, slope: '58°', saturation: '88%', status: 'HIGH RISK' },
  { name: 'Phata-Guptkashi Hillside Failure', lat: 30.575, lon: 79.040, slope: '48°', saturation: '85%', status: 'CRITICAL' },
  { name: 'Joshimath Ravigram Fault Line', lat: 30.562, lon: 79.570, slope: '44°', saturation: '79%', status: 'ELEVATED' },
]

// Designated Shelters
const MAP_SHELTERS = [
  { name: 'Rudraprayag Polytechnic Relief Camp', lat: 30.292, lon: 78.995, capacity: '600 beds', status: 'Operational', type: 'Shelter' },
  { name: 'Gaurikund Base Shelter', lat: 30.650, lon: 79.028, capacity: '1,200 beds', status: 'Filling Fast', type: 'Shelter' },
  { name: 'Agastyamuni Sports Complex', lat: 30.395, lon: 79.032, capacity: '1,500 beds', status: 'Primary Hub', type: 'Camp' },
  { name: 'Guptkashi Helipad Transit Camp', lat: 30.525, lon: 79.080, capacity: '400 beds', status: 'Aviation Ready', type: 'Helipad' },
  { name: 'Gauchar Airstrip Disaster Logistics Hub', lat: 30.288, lon: 79.155, capacity: '2,500 beds', status: 'State Command', type: 'Airfield' },
]

export default function MapPage() {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const tileLayerRef = useRef<L.TileLayer | null>(null)
  
  // Layer Groups
  const floodGroupRef = useRef<L.LayerGroup | null>(null)
  const landslideGroupRef = useRef<L.LayerGroup | null>(null)
  const riversGroupRef = useRef<L.LayerGroup | null>(null)
  const sheltersGroupRef = useRef<L.LayerGroup | null>(null)
  const markersGroupRef = useRef<L.LayerGroup | null>(null)
  const lastMouseRef = useRef(0)

  const { selectedRegion, setSelectedRegion } = useAppStore()
  const navigate = useNavigate()

  const [activeBaseLayer, setActiveBaseLayer] = useState<'dark' | 'satellite' | 'terrain'>('dark')
  const [activeLayers, setActiveLayers] = useState({
    flood: true,
    landslide: true,
    rivers: true,
    shelters: true,
  })

  const [selectedPoint, setSelectedPoint] = useState<RegionPoint>(
    REGION_POINTS.find((p) => p.code === selectedRegion) || REGION_POINTS[0]
  )
  const [coordsHud, setCoordsHud] = useState({ lat: 30.5, lon: 79.1, zoom: 9 })
  const [points, setPoints] = useState<RegionPoint[]>(REGION_POINTS)

  // Fetch regions + risk GeoJSON and overlay live risk attributes onto markers
  useEffect(() => {
    let cancelled = false
    Promise.allSettled([regionsApi.list(), mapsApi.riskGeoJSON()])
      .then(([regsRes, geoRes]) => {
        if (cancelled) return
        const propsByCode = new Map<string, any>()

        const gj = geoRes.status === 'fulfilled' ? geoRes.value.data : null
        const features: any[] = Array.isArray(gj?.features) ? gj.features : (Array.isArray(gj) ? gj : [])
        features.forEach((f: any) => {
          const p = f?.properties ?? f ?? {}
          const code = p.code ?? p.region_code ?? p.id ?? p.region
          if (code != null) propsByCode.set(String(code).toLowerCase(), p)
        })

        if (regsRes.status === 'fulfilled') {
          const rd = regsRes.value.data
          const list: any[] = Array.isArray(rd) ? rd : (rd?.regions ?? [])
          list.forEach((r: any) => {
            const code = r.code ?? r.region_code ?? r.id
            if (code != null && !propsByCode.has(String(code).toLowerCase())) {
              propsByCode.set(String(code).toLowerCase(), r)
            }
          })
        }

        if (!propsByCode.size) return
        const enrich = (pt: RegionPoint): RegionPoint => {
          const p = propsByCode.get(pt.code.toLowerCase())
          if (!p) return pt
          const lvl = String(p.risk_level ?? p.level ?? pt.riskLevel).toUpperCase()
          const num = (v: any, fallback: number, isProb = false) => {
            const n = Number(v)
            if (!Number.isFinite(n)) return fallback
            if (isProb) return n > 1 ? Math.min(1, n / 100) : Math.max(0, Math.min(1, n))
            return n
          }
          return {
            ...pt,
            name: p.region_name ?? p.name ?? pt.name,
            riskLevel: (['CRITICAL', 'HIGH', 'ELEVATED', 'MODERATE', 'LOW'].includes(lvl) ? lvl : pt.riskLevel) as RegionPoint['riskLevel'],
            score: num(p.overall_score ?? p.pralay_risk_index ?? p.risk_index ?? p.score, pt.score),
            floodProb: num(p.flood_probability, pt.floodProb, true),
            landslideProb: num(p.landslide_probability, pt.landslideProb, true),
            population: num(p.population_at_risk ?? p.population, pt.population),
          }
        }
        setPoints((prev) => prev.map(enrich))
        setSelectedPoint((prev) => enrich(prev))
      })
      .catch(() => { /* keep static points */ })
    return () => { cancelled = true }
  }, [])

  // Initialize Base Map
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
    }

    const map = L.map(mapContainerRef.current, {
      center: [30.45, 79.15],
      zoom: 9,
      minZoom: 7,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
    })

    const initialTile = L.tileLayer(getBasemapUrl('dark'), {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map)
    tileLayerRef.current = initialTile

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    // Track mouse coords for GIS HUD (throttled ~10 Hz)
    map.on('mousemove', (e) => {
      const now = Date.now()
      if (now - lastMouseRef.current < 100) return
      lastMouseRef.current = now
      setCoordsHud({
        lat: Number(e.latlng.lat.toFixed(4)),
        lon: Number(e.latlng.lng.toFixed(4)),
        zoom: map.getZoom(),
      })
    })

    // Setup Layer Groups
    floodGroupRef.current = L.layerGroup().addTo(map)
    landslideGroupRef.current = L.layerGroup().addTo(map)
    riversGroupRef.current = L.layerGroup().addTo(map)
    sheltersGroupRef.current = L.layerGroup().addTo(map)
    markersGroupRef.current = L.layerGroup().addTo(map)

    mapInstanceRef.current = map

    return () => {
      map.remove()
      mapInstanceRef.current = null
    }
  }, [setSelectedRegion])

  // Draw / refresh region risk markers whenever enriched points change
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !markersGroupRef.current) return
    markersGroupRef.current.clearLayers()

    points.forEach((point) => {
      const color = COLOR_MAP[point.riskLevel]

      const customIcon = L.divIcon({
        className: 'custom-map-marker',
        html: `
          <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
            <div style="position: absolute; width: 30px; height: 30px; border-radius: 50%; background: ${color}; opacity: 0.35; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
            <div style="position: absolute; width: 20px; height: 20px; border-radius: 50%; background: ${color}; border: 2.5px solid #ffffff; box-shadow: 0 0 16px ${color}; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: bold; color: #fff;">
              !
            </div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      })

      const marker = L.marker([point.lat, point.lon], { icon: customIcon })

      marker.on('click', () => {
        setSelectedPoint(point)
        setSelectedRegion(point.code)
        map.flyTo([point.lat, point.lon], 11, { duration: 1.2 })
      })

      marker.bindTooltip(
        `<div style="font-family: inherit;">
          <strong style="font-size: 13px; color: #fff;">${point.name}</strong><br/>
          <span style="color:${color};font-weight:700;">${point.riskLevel} RISK (Score: ${point.score}/100)</span><br/>
          <span style="font-size: 11px; color: #94a3b8;">${point.river} Basin • ${point.elevation}m</span>
        </div>`,
        { direction: 'top', offset: [0, -14], className: 'leaflet-tooltip-dark' }
      )

      markersGroupRef.current?.addLayer(marker)
    })
  }, [points, setSelectedRegion])

  // Switch Base Tile Layer
  useEffect(() => {
    if (!mapInstanceRef.current) return

    const baseUrls = {
      dark: getBasemapUrl('dark'),
      satellite: getBasemapUrl('satellite'),
      terrain: getBasemapUrl('topo'),
    }

    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current)
    }

    tileLayerRef.current = L.tileLayer(baseUrls[activeBaseLayer], {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(mapInstanceRef.current)
  }, [activeBaseLayer])

  // Update Hazard Layers (Flood, Landslide, Rivers, Shelters)
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return

    // ── 1. Flood Inundation Layer ──────────────────────────────────────────
    if (floodGroupRef.current) {
      floodGroupRef.current.clearLayers()
      if (activeLayers.flood) {
        // Mandakini Flood Corridor Polygon (Kedarnath -> Guptkashi -> Kund -> Rudraprayag)
        const floodCorridor = L.polygon([
          [30.738, 79.062],
          [30.730, 79.074],
          [30.615, 79.040],
          [30.455, 79.016],
          [30.290, 78.988],
          [30.280, 78.975],
          [30.445, 79.002],
          [30.608, 79.028],
        ], {
          color: '#0284c7',
          fillColor: '#38bdf8',
          fillOpacity: 0.28,
          weight: 2,
          dashArray: '4, 4',
        })
        floodCorridor.bindPopup(`
          <div style="font-family: inherit;">
            <strong style="color: #38bdf8; font-size: 13px;">🌊 Mandakini High Flood Inundation Corridor</strong>
            <p style="font-size: 11px; margin-top: 4px; color: #cbd5e1;">Valley floor zone exposed to flash flooding, torrential surge, and bank erosion during extreme precipitation.</p>
            <div style="font-size: 11px; font-weight: bold; color: #ef4444; margin-top: 4px;">Hydrodynamic Risk: CRITICAL</div>
          </div>
        `)
        floodGroupRef.current.addLayer(floodCorridor)

        // Alaknanda Flood Buffer (Chamoli - Joshimath corridor)
        const alaknandaCorridor = L.polygon([
          [30.565, 79.570],
          [30.550, 79.580],
          [30.415, 79.340],
          [30.400, 79.325],
          [30.288, 78.988],
          [30.292, 78.978],
          [30.412, 79.315],
          [30.560, 79.555],
        ], {
          color: '#2563eb',
          fillColor: '#60a5fa',
          fillOpacity: 0.22,
          weight: 2,
        })
        alaknandaCorridor.bindPopup(`
          <div style="font-family: inherit;">
            <strong style="color: #60a5fa; font-size: 13px;">🌊 Alaknanda River Surge Corridor</strong>
            <p style="font-size: 11px; margin-top: 4px; color: #cbd5e1;">Continuous discharge channel receiving snowmelt and upper catchment glacial runoff.</p>
          </div>
        `)
        floodGroupRef.current.addLayer(alaknandaCorridor)
      }
    }

    // ── 2. Landslide Hazard Slopes Layer ───────────────────────────────────
    if (landslideGroupRef.current) {
      landslideGroupRef.current.clearLayers()
      if (activeLayers.landslide) {
        LANDSLIDE_SLOPES.forEach((slope) => {
          const circle = L.circle([slope.lat, slope.lon], {
            radius: 2200,
            color: '#f97316',
            fillColor: '#ea580c',
            fillOpacity: 0.35,
            weight: 2,
          })

          const icon = L.divIcon({
            className: 'landslide-marker',
            html: `
              <div style="width: 22px; height: 22px; border-radius: 6px; background: rgba(234, 88, 12, 0.9); border: 1.5px solid #ffedd5; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 10px rgba(234, 88, 12, 0.8);">
                <span style="color: #fff; font-size: 11px; font-weight: 800;">⛰️</span>
              </div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          })
          const marker = L.marker([slope.lat, slope.lon], { icon })

          marker.bindTooltip(`
            <div>
              <strong style="color: #fdba74;">${slope.name}</strong><br/>
              <span style="font-size: 11px; color: #f8fafc;">Slope: ${slope.slope} • Saturation: ${slope.saturation}</span><br/>
              <span style="font-size: 10px; font-weight: bold; color: #ef4444;">${slope.status}</span>
            </div>
          `, { direction: 'top', offset: [0, -10], className: 'leaflet-tooltip-dark' })

          landslideGroupRef.current?.addLayer(circle)
          landslideGroupRef.current?.addLayer(marker)
        })
      }
    }

    // ── 3. Rivers & Real-Time CWC Gauges Layer ─────────────────────────────
    if (riversGroupRef.current) {
      riversGroupRef.current.clearLayers()
      if (activeLayers.rivers) {
        // River Polylines
        const mandakiniLine = L.polyline([
          [30.7346, 79.0669],
          [30.6124, 79.0345],
          [30.4500, 79.0100],
          [30.2858, 78.9806],
        ], { color: '#06b6d4', weight: 4, opacity: 0.85 })
        riversGroupRef.current.addLayer(mandakiniLine)

        const alaknandaLine = L.polyline([
          [30.7420, 79.4930],
          [30.5576, 79.5664],
          [30.4087, 79.3303],
          [30.2858, 78.9806],
          [30.1460, 78.5990],
        ], { color: '#38bdf8', weight: 4.5, opacity: 0.85 })
        riversGroupRef.current.addLayer(alaknandaLine)

        // CWC Gauges
        RIVER_GAUGES.forEach((g) => {
          const icon = L.divIcon({
            className: 'river-gauge-marker',
            html: `
              <div style="background: rgba(6, 182, 212, 0.95); width: 24px; height: 24px; border-radius: 50%; border: 2px solid #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 10px #06b6d4;">
                <span style="color: #ffffff; font-size: 10px; font-weight: bold;">≈</span>
              </div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          })
          const marker = L.marker([g.lat, g.lon], { icon })
          marker.bindTooltip(`
            <div>
              <strong style="color: #67e8f9;">${g.name}</strong><br/>
              <span style="font-size: 11px;">Stage Level: <strong>${g.level}</strong> (Danger: ${g.dangerLevel})</span><br/>
              <span style="font-size: 11px;">Discharge: ${g.discharge}</span>
            </div>
          `, { direction: 'top', offset: [0, -12], className: 'leaflet-tooltip-dark' })
          riversGroupRef.current?.addLayer(marker)
        })
      }
    }

    // ── 4. Shelters & Helipads Layer ──────────────────────────────────────
    if (sheltersGroupRef.current) {
      sheltersGroupRef.current.clearLayers()
      if (activeLayers.shelters) {
        MAP_SHELTERS.forEach((sh) => {
          const icon = L.divIcon({
            className: 'shelter-marker',
            html: `
              <div style="background: rgba(16, 185, 129, 0.95); width: 26px; height: 26px; border-radius: 8px; border: 2px solid #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px rgba(16, 185, 129, 0.8);">
                <span style="color: #ffffff; font-size: 11px; font-weight: bold;">${sh.type === 'Helipad' || sh.type === 'Airfield' ? '🚁' : '🏥'}</span>
              </div>
            `,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          })
          const marker = L.marker([sh.lat, sh.lon], { icon })
          marker.bindTooltip(`
            <div>
              <strong style="color: #6ee7b7;">${sh.name}</strong><br/>
              <span style="font-size: 11px;">Capacity: ${sh.capacity} • ${sh.type}</span><br/>
              <span style="font-size: 10px; font-weight: bold; color: #34d399;">Status: ${sh.status}</span>
            </div>
          `, { direction: 'top', offset: [0, -12], className: 'leaflet-tooltip-dark' })
          sheltersGroupRef.current?.addLayer(marker)
        })
      }
    }
  }, [activeLayers])

  const handleSelect = (point: RegionPoint) => {
    setSelectedPoint(point)
    setSelectedRegion(point.code)
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([point.lat, point.lon], 11, { duration: 1.2 })
    }
  }

  const handleResetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([30.45, 79.15], 9, { duration: 1 })
    }
  }

  return (
    <div className="relative h-[calc(100vh-61px)] w-full overflow-hidden flex select-none">
      {/* Map Container */}
      <div ref={mapContainerRef} className="flex-1 h-full w-full z-0" />

      {/* Top Left Floating Filter & GIS Control Panel */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-3 pointer-events-auto">
        <div className="glass-card p-4 backdrop-blur-md bg-[rgba(4,13,26,0.92)] border border-[rgba(59,109,196,0.35)] shadow-2xl rounded-2xl w-80">
          <div className="flex items-center justify-between mb-3 border-b border-[rgba(59,109,196,0.2)] pb-2.5">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[#6a96e0]" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">GIS Hazard Overlays</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> DEMO TELEMETRY
            </span>
          </div>

          {/* Basemap Switcher */}
          <div className="mb-3">
            <span className="text-[10px] uppercase font-mono text-slate-400 block mb-1.5">Basemap Style</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['dark', 'satellite', 'terrain'] as const).map((style) => (
                <button
                  key={style}
                  onClick={() => setActiveBaseLayer(style)}
                  className={`py-1 text-[11px] font-semibold rounded-lg capitalize transition-colors ${
                    activeBaseLayer === style
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-slate-900/60 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Hazard Layer Checkboxes */}
          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between p-2 rounded-lg bg-[rgba(21,58,128,0.2)] hover:bg-[rgba(21,58,128,0.35)] cursor-pointer transition-colors">
              <span className="flex items-center gap-2 text-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-sm" /> Flood Inundation Corridors
              </span>
              <input
                type="checkbox"
                checked={activeLayers.flood}
                onChange={(e) => setActiveLayers({ ...activeLayers, flood: e.target.checked })}
                className="rounded accent-sky-500 w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg bg-[rgba(21,58,128,0.2)] hover:bg-[rgba(21,58,128,0.35)] cursor-pointer transition-colors">
              <span className="flex items-center gap-2 text-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm" /> Landslide Hazard Slopes
              </span>
              <input
                type="checkbox"
                checked={activeLayers.landslide}
                onChange={(e) => setActiveLayers({ ...activeLayers, landslide: e.target.checked })}
                className="rounded accent-amber-500 w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg bg-[rgba(21,58,128,0.2)] hover:bg-[rgba(21,58,128,0.35)] cursor-pointer transition-colors">
              <span className="flex items-center gap-2 text-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-sm" /> Rivers & CWC Flow Gauges (Demo)
              </span>
              <input
                type="checkbox"
                checked={activeLayers.rivers}
                onChange={(e) => setActiveLayers({ ...activeLayers, rivers: e.target.checked })}
                className="rounded accent-cyan-400 w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg bg-[rgba(21,58,128,0.2)] hover:bg-[rgba(21,58,128,0.35)] cursor-pointer transition-colors">
              <span className="flex items-center gap-2 text-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm" /> Shelters & Helipads
              </span>
              <input
                type="checkbox"
                checked={activeLayers.shelters}
                onChange={(e) => setActiveLayers({ ...activeLayers, shelters: e.target.checked })}
                className="rounded accent-emerald-400 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          <div className="mt-3 pt-2 border-t border-[rgba(59,109,196,0.2)] flex items-center justify-between">
            <button
              onClick={handleResetView}
              className="text-[11px] text-[#6a96e0] hover:text-white flex items-center gap-1 transition-colors"
            >
              <Maximize2 size={12} /> Fit Uttarakhand Bounds
            </button>
            <span className="text-[10px] text-slate-400 font-mono">EPSG:3857</span>
          </div>
        </div>

        {/* Legend */}
        <div className="glass-card p-3 backdrop-blur-md bg-[rgba(4,13,26,0.92)] border border-[rgba(59,109,196,0.3)] rounded-xl w-80">
          <div className="text-[10px] font-semibold tracking-wider uppercase text-slate-400 mb-2">
            Threat Severity Gradient
          </div>
          <div className="grid grid-cols-5 gap-1 text-[10px] font-mono text-center">
            <div className="p-1 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-bold">CRITICAL</div>
            <div className="p-1 rounded bg-orange-500/20 text-orange-300 border border-orange-500/40 font-bold">HIGH</div>
            <div className="p-1 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-500/40 font-bold">ELEVATED</div>
            <div className="p-1 rounded bg-green-500/20 text-green-300 border border-green-500/40 font-bold">MODERATE</div>
            <div className="p-1 rounded bg-blue-500/20 text-blue-300 border border-blue-500/40 font-bold">LOW</div>
          </div>
        </div>
      </div>

      {/* Bottom GIS Coordinate Bar HUD */}
      <div className="absolute bottom-3 left-4 z-10 pointer-events-auto">
        <div className="px-3 py-1.5 rounded-lg bg-[rgba(4,13,26,0.85)] border border-[rgba(59,109,196,0.3)] backdrop-blur-md flex items-center gap-4 text-[11px] font-mono text-slate-300">
          <span className="flex items-center gap-1.5">
            <Compass size={13} className="text-cyan-400" />
            <span>LAT: <span className="text-white font-bold">{coordsHud.lat}°N</span></span>
            <span>LON: <span className="text-white font-bold">{coordsHud.lon}°E</span></span>
          </span>
          <span className="text-slate-500">|</span>
          <span>ZOOM: <span className="text-white font-bold">{coordsHud.zoom}x</span></span>
          <span className="text-slate-500">|</span>
          <span className="text-emerald-400 font-bold flex items-center gap-1">
            <Radio size={11} className="animate-pulse" /> DEMO TELEMETRY (SYNTHETIC)
          </span>
        </div>
      </div>

      {/* Right Drawer: Selected Region Telemetry Inspector */}
      <div className="absolute top-4 right-4 bottom-4 w-96 z-10 pointer-events-auto flex flex-col">
        <div className="glass-card p-5 h-full backdrop-blur-md bg-[rgba(4,13,26,0.92)] border border-[rgba(59,109,196,0.35)] shadow-2xl rounded-2xl flex flex-col justify-between overflow-y-auto">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-[rgba(59,109,196,0.2)] pb-4">
              <div>
                <span className="text-[10px] font-mono text-[#6a96e0] uppercase tracking-wider block">
                  INSPECTED SECTOR
                </span>
                <h2 className="text-xl font-extrabold text-white tracking-tight mt-0.5">
                  {selectedPoint.name}
                </h2>
                <div className="text-xs text-slate-400 flex items-center gap-2 mt-1">
                  <span>Basin: {selectedPoint.river}</span>
                  <span>•</span>
                  <span>Elev: {selectedPoint.elevation}m MSL</span>
                </div>
              </div>
              <span
                className="text-xs px-2.5 py-1 rounded-lg font-bold font-mono"
                style={{
                  backgroundColor: `${COLOR_MAP[selectedPoint.riskLevel]}20`,
                  color: COLOR_MAP[selectedPoint.riskLevel],
                  border: `1px solid ${COLOR_MAP[selectedPoint.riskLevel]}50`,
                }}
              >
                {selectedPoint.riskLevel}
              </span>
            </div>

            {/* Score Banner */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-[rgba(21,58,128,0.4)] to-[rgba(7,20,40,0.6)] border border-[rgba(59,109,196,0.3)]">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-300">Composite Risk Score</span>
                <span className="text-3xl font-extrabold text-white font-['Outfit']">
                  {selectedPoint.score}
                  <span className="text-xs text-slate-400 font-mono"> / 100</span>
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${selectedPoint.score}%`,
                    backgroundColor: COLOR_MAP[selectedPoint.riskLevel],
                  }}
                />
              </div>
            </div>

            {/* Dynamic Sector Warning Notice */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-200/90 leading-relaxed font-sans">
                {selectedPoint.warningText}
              </p>
            </div>

            {/* Hazard Breakdown */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
                <span className="text-slate-400 block text-[10px] uppercase">Flood Probability</span>
                <span className="text-lg font-bold text-cyan-300 font-mono mt-1 block">
                  {(selectedPoint.floodProb * 100).toFixed(0)}%
                </span>
                <span className="text-[10px] text-red-400 mt-0.5 block">High valley risk</span>
              </div>
              <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
                <span className="text-slate-400 block text-[10px] uppercase">Landslide Probability</span>
                <span className="text-lg font-bold text-amber-300 font-mono mt-1 block">
                  {(selectedPoint.landslideProb * 100).toFixed(0)}%
                </span>
                <span className="text-[10px] text-amber-400 mt-0.5 block">Debris flow potential</span>
              </div>
              <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
                <span className="text-slate-400 block text-[10px] uppercase">24h Rainfall</span>
                <span className="text-lg font-bold text-white font-mono mt-1 block">
                  {selectedPoint.rainfall24h} mm
                </span>
                <span className="text-[10px] text-cyan-400 mt-0.5 block">Torrential rate</span>
              </div>
              <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
                <span className="text-slate-400 block text-[10px] uppercase">Sector Population</span>
                <span className="text-lg font-bold text-white font-mono mt-1 block">
                  {selectedPoint.population.toLocaleString()}
                </span>
                <span className="text-[10px] text-blue-400 mt-0.5 block">Includes pilgrims</span>
              </div>
            </div>

            {/* Region Selector Pills in drawer */}
            <div className="pt-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-2 font-mono">
                Jump to District:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {points.map((pt) => (
                  <button
                    key={pt.code}
                    onClick={() => handleSelect(pt)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs text-left truncate transition-all ${
                      selectedPoint.code === pt.code
                        ? 'bg-[rgba(21,58,128,0.8)] text-white border border-[#6a96e0] font-semibold'
                        : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {pt.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="space-y-2 pt-4 border-t border-[rgba(59,109,196,0.2)]">
            <button
              onClick={() => navigate('/evacuation')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold tracking-wide flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              <Route size={15} /> Calculate Evacuation Corridors
            </button>
            <button
              onClick={() => navigate('/risk')}
              className="w-full py-2 rounded-xl bg-[rgba(21,58,128,0.3)] hover:bg-[rgba(21,58,128,0.6)] border border-[rgba(59,109,196,0.3)] text-[#6a96e0] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShieldAlert size={14} /> Full Explainable Risk Assessment
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
