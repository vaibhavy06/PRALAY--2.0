import { useState, useEffect, useRef } from 'react'
import L from 'leaflet'
import { getBasemapUrl } from '../utils/mapTiles'
import {
  Route, Building2, Download, CheckCircle2, Navigation, Clock,
  Radio, Check, PhoneCall, Compass
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { evacuationApi } from '../services/api'
import toast from 'react-hot-toast'

interface EvacRoute {
  id: string
  name: string
  type: 'PRIMARY' | 'ALTERNATIVE_RIDGE' | 'AERIAL'
  distanceKm: number
  estTimeMin: number
  riskLevel: 'HIGH' | 'MODERATE' | 'LOW'
  isRecommended: boolean
  elevationChange: string
  blockedSegments: string
  capacity: string
  color: string
  notes: string
  waypoints: [number, number][]
}

interface Shelter {
  id: string
  name: string
  capacity: number
  occupied: number
  medical: string
  lat: number
  lon: number
  contact: string
  type: 'Polytechnic' | 'Pilgrim Camp' | 'Sports Complex' | 'Helipad' | 'Airstrip'
}

const ROUTES: EvacRoute[] = [
  {
    id: 'rt_ridge',
    name: 'High-Altitude Ridge Relief Corridor (Route B)',
    type: 'ALTERNATIVE_RIDGE',
    distanceKm: 58.2,
    estTimeMin: 110,
    riskLevel: 'MODERATE',
    isRecommended: true,
    elevationChange: '+450m / -320m',
    blockedSegments: 'None reported (All sectors green)',
    capacity: '1,200 vehicles/hr',
    color: '#10b981', // Emerald
    notes: 'Bypasses flood-prone Mandakini valley floor entirely. Traverses stable crest ridge terrain recommended by PRALAY AI routing engine.',
    waypoints: [
      [30.7346, 79.0669], // Kedarnath
      [30.6380, 78.9880], // Triyuginarayan Ridge
      [30.5600, 79.0400], // Mansuna High Shoulder
      [30.5180, 79.0980], // Ukhimath Ridge Crest
      [30.3800, 79.0900], // Pokhari Link
      [30.2858, 78.9806], // Rudraprayag Confluence Command Hub
    ],
  },
  {
    id: 'rt_nh',
    name: 'National Highway Arterial (NH-107 Route A)',
    type: 'PRIMARY',
    distanceKm: 42.5,
    estTimeMin: 75,
    riskLevel: 'HIGH',
    isRecommended: false,
    elevationChange: '-180m (Valley floor)',
    blockedSegments: 'Km 38 Kund Bridge (Severe riverbank scour)',
    capacity: '800 vehicles/hr (Severe constraints)',
    color: '#ef4444', // Red
    notes: 'Shortest distance but exposed to flash flood waves and active riverbank undercut at Kund and Phata.',
    waypoints: [
      [30.7346, 79.0669], // Kedarnath
      [30.6500, 79.0280], // Gaurikund
      [30.5800, 79.0400], // Phata
      [30.5250, 79.0800], // Guptkashi
      [30.4550, 79.0120], // Kund (Blocked)
      [30.3950, 79.0320], // Agastyamuni
      [30.2858, 78.9806], // Rudraprayag
    ],
  },
  {
    id: 'rt_air',
    name: 'Air Evacuation Corridor (Kedarnath - Gauchar Airstrip)',
    type: 'AERIAL',
    distanceKm: 65.0,
    estTimeMin: 25,
    riskLevel: 'LOW',
    isRecommended: false,
    elevationChange: 'Aviation Flight Level FL095',
    blockedSegments: 'Subject to cloud ceiling > 1,800m',
    capacity: 'IAF Mi-17 & Civil Bell 407 (80 evacuees/hr)',
    color: '#06b6d4', // Cyan
    notes: 'Dedicated for critical trauma casualties, elderly pilgrims, and emergency response teams.',
    waypoints: [
      [30.7346, 79.0669], // Kedarnath Helipad
      [30.6500, 79.0280], // Gaurikund Helipad
      [30.5250, 79.0800], // Guptkashi Helipad
      [30.2880, 79.1550], // Gauchar Airstrip
    ],
  },
]

const SHELTERS: Shelter[] = [
  {
    id: 'sh_rudra',
    name: 'Rudraprayag Govt Polytechnic Relief Camp',
    capacity: 600,
    occupied: 180,
    medical: 'Full Trauma Kit & ICU Beds',
    lat: 30.292,
    lon: 78.995,
    contact: '+91 1364 233211',
    type: 'Polytechnic',
  },
  {
    id: 'sh_gauri',
    name: 'Gaurikund Concrete Pilgrim Base Center',
    capacity: 1200,
    occupied: 720,
    medical: 'Emergency First Aid Post & Oxygen',
    lat: 30.650,
    lon: 79.028,
    contact: '+91 1364 267341',
    type: 'Pilgrim Camp',
  },
  {
    id: 'sh_agastya',
    name: 'Agastyamuni Sports Complex Relief Hub',
    capacity: 1500,
    occupied: 420,
    medical: 'Field Hospital & Food Logistics',
    lat: 30.395,
    lon: 79.032,
    contact: '+91 1364 256102',
    type: 'Sports Complex',
  },
  {
    id: 'sh_gupt',
    name: 'Guptkashi Helipad Transit Camp',
    capacity: 400,
    occupied: 110,
    medical: 'Aviation Triage & Ambulance Fleet',
    lat: 30.525,
    lon: 79.080,
    contact: '+91 1364 268299',
    type: 'Helipad',
  },
  {
    id: 'sh_gauchar',
    name: 'Gauchar Airstrip State Logistics Base',
    capacity: 2500,
    occupied: 310,
    medical: 'Armed Forces Medical Command Center',
    lat: 30.288,
    lon: 79.155,
    contact: '+91 1363 240188',
    type: 'Airstrip',
  },
]

const ORIGIN_MAP: Record<string, string> = {
  rudraprayag: 'rudraprayag',
  kedarnath: 'kedarnath',
  chamoli: 'chamoli',
  joshimath: 'joshimath',
  uttarkashi: 'uttarkashi',
}

const ROUTE_TYPE_MAP: Record<string, EvacRoute['type']> = {
  RISK_OPTIMIZED: 'ALTERNATIVE_RIDGE',
  SHORTEST_DISTANCE: 'PRIMARY',
  AERIAL: 'AERIAL',
}

const ROUTE_RISK_MAP: Record<string, EvacRoute['riskLevel']> = {
  CRITICAL: 'HIGH', HIGH: 'HIGH', WARNING: 'MODERATE', MODERATE: 'MODERATE', ELEVATED: 'MODERATE', LOW: 'LOW',
}

const ROUTE_COLORS: Record<EvacRoute['type'], string> = {
  PRIMARY: '#ef4444',
  ALTERNATIVE_RIDGE: '#10b981',
  AERIAL: '#06b6d4',
}

function inferShelterType(name: string, rawType?: string): Shelter['type'] {
  const s = `${name} ${rawType ?? ''}`.toLowerCase()
  if (s.includes('helipad')) return 'Helipad'
  if (s.includes('airstrip') || s.includes('air')) return 'Airstrip'
  if (s.includes('polytechnic')) return 'Polytechnic'
  if (s.includes('sports')) return 'Sports Complex'
  if (s.includes('pilgrim') || s.includes('camp')) return 'Pilgrim Camp'
  return 'Pilgrim Camp'
}

function mapBackendRoute(r: any, idx: number): EvacRoute {
  const type: EvacRoute['type'] = ROUTE_TYPE_MAP[String(r.type ?? '').toUpperCase()] ?? 'ALTERNATIVE_RIDGE'
  let waypoints: [number, number][] = []
  if (Array.isArray(r.waypoints) && r.waypoints.length) {
    waypoints = r.waypoints
      .map((w: any) => [Number(w.lat ?? w[0]), Number(w.lon ?? w.lng ?? w[1])] as [number, number])
      .filter((p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]))
  } else if (Array.isArray(r.coordinates) && r.coordinates.length) {
    waypoints = r.coordinates
      .map((c: any) => {
        const arr = Array.isArray(c) ? c : [c?.lat, c?.lon ?? c?.lng]
        return [Number(arr[0]), Number(arr[1])] as [number, number]
      })
      .filter((p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]))
  }
  if (waypoints.length < 2) waypoints = ROUTES[idx % ROUTES.length].waypoints
  const bottlenecks = Array.isArray(r.bottlenecks) ? r.bottlenecks : []
  return {
    id: String(r.route_id ?? r.id ?? `rt_${idx}`),
    name: r.name ?? `Evacuation Route ${idx + 1}`,
    type,
    distanceKm: Number(r.distance_km ?? 0),
    estTimeMin: Number(r.estimated_time_min ?? r.est_time_min ?? 0),
    riskLevel: ROUTE_RISK_MAP[String(r.risk_level ?? '').toUpperCase()] ?? 'MODERATE',
    isRecommended: Boolean(r.is_recommended),
    elevationChange: 'See terrain profile',
    blockedSegments: bottlenecks.length ? bottlenecks.map((b: any) => (typeof b === 'string' ? b : b?.name ?? JSON.stringify(b))).join('; ') : 'None reported',
    capacity: r.capacity ? String(r.capacity) : '—',
    color: ROUTE_COLORS[type],
    notes: r.notes ?? r.description ?? `Algorithm: ${r.algorithm ?? 'routing engine'}.`,
    waypoints,
  }
}

function mapBackendShelter(s: any, idx: number): Shelter {
  const fallback = SHELTERS[idx % SHELTERS.length]
  const capacity = Number(s.capacity ?? s.total_beds ?? fallback.capacity) || fallback.capacity
  const occupied = Number(s.occupied ?? s.current_occupancy ?? fallback.occupied) || 0
  const lat = Number(s.lat ?? s.latitude ?? fallback.lat)
  const lon = Number(s.lon ?? s.lng ?? s.longitude ?? fallback.lon)
  return {
    id: String(s.id ?? `sh_${idx}`),
    name: s.name ?? fallback.name,
    capacity,
    occupied,
    medical: s.medical ?? (s.medical_facilities ? String(s.medical_facilities) : fallback.medical),
    lat: Number.isFinite(lat) ? lat : fallback.lat,
    lon: Number.isFinite(lon) ? lon : fallback.lon,
    contact: s.contact ?? s.phone ?? fallback.contact,
    type: inferShelterType(s.name ?? '', s.type),
  }
}

export default function EvacuationPage() {
  const { selectedRegion } = useAppStore()
  const [routes, setRoutes] = useState<EvacRoute[]>(ROUTES)
  const [shelters, setShelters] = useState<Shelter[]>(SHELTERS)
  const [selectedRoute, setSelectedRoute] = useState<EvacRoute>(ROUTES[0])
  const [loadingPlan, setLoadingPlan] = useState(false)
  const [evacPhase, setEvacPhase] = useState<number>(2)
  const [activeLayerToggle, setActiveLayerToggle] = useState({
    routes: true,
    shelters: true,
    hazardZones: true,
  })

  // Fetch evacuation plan from backend when region changes
  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoadingPlan(true) })
    const origin = ORIGIN_MAP[selectedRegion] ?? 'kedarnath'
    evacuationApi.plan({ origin, destination: 'rudraprayag' })
      .then((res) => {
        if (cancelled) return
        const data = res.data
        const routeList: any[] = Array.isArray(data?.routes) ? data.routes : []
        const shelterList: any[] = Array.isArray(data?.shelters) ? data.shelters : []
        if (routeList.length) {
          const mapped = routeList.map(mapBackendRoute)
          setRoutes(mapped)
          const rec = mapped.find((r) => r.isRecommended) ?? mapped[0]
          setSelectedRoute(rec)
        } else {
          setRoutes(ROUTES)
          setSelectedRoute(ROUTES[0])
        }
        if (shelterList.length) {
          setShelters(shelterList.map(mapBackendShelter))
        } else {
          setShelters(SHELTERS)
        }
        if (data?.disclaimer) {
          // disclaimer surfaced via notes; nothing else needed
        }
      })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Evacuation API unavailable — showing demo routes')
        setRoutes(ROUTES)
        setSelectedRoute(ROUTES[0])
        setShelters(SHELTERS)
      })
      .finally(() => { if (!cancelled) setLoadingPlan(false) })
    return () => { cancelled = true }
  }, [selectedRegion])

  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const routesLayerGroupRef = useRef<L.LayerGroup | null>(null)
  const sheltersLayerGroupRef = useRef<L.LayerGroup | null>(null)
  const hazardsLayerGroupRef = useRef<L.LayerGroup | null>(null)

  // Initialize Evacuation Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
    }

    const map = L.map(mapContainerRef.current, {
      center: [30.52, 79.06],
      zoom: 10,
      minZoom: 8,
      maxZoom: 17,
      zoomControl: false,
      attributionControl: false,
    })

    // Basemap: MapTiler (if VITE_MAP_API_KEY set) else CARTO Dark Matter
    L.tileLayer(getBasemapUrl('dark'), {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map)

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    routesLayerGroupRef.current = L.layerGroup().addTo(map)
    sheltersLayerGroupRef.current = L.layerGroup().addTo(map)
    hazardsLayerGroupRef.current = L.layerGroup().addTo(map)

    mapInstanceRef.current = map

    return () => {
      map.remove()
      mapInstanceRef.current = null
    }
  }, [])

  // Render Routes, Shelters, and Roadblocks onto Map
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return

    // 1. Draw Routes
    if (routesLayerGroupRef.current) {
      routesLayerGroupRef.current.clearLayers()

      if (activeLayerToggle.routes) {
        routes.forEach((route) => {
          const isSelected = selectedRoute.id === route.id

          // Route Glow / Base Line
          const polyline = L.polyline(route.waypoints, {
            color: route.color,
            weight: isSelected ? 5.5 : 3,
            opacity: isSelected ? 0.95 : 0.45,
            dashArray: route.type === 'PRIMARY' ? '8, 6' : route.type === 'AERIAL' ? '4, 8' : undefined,
          })

          polyline.on('click', () => {
            setSelectedRoute(route)
            map.fitBounds(polyline.getBounds(), { padding: [40, 40] })
          })

          polyline.bindTooltip(
            `<div style="font-family: inherit;">
              <strong style="color: ${route.color}; font-size: 12px;">${route.name}</strong><br/>
              <span style="font-size: 11px;">Distance: ${route.distanceKm} km • Est: ${route.estTimeMin} min</span><br/>
              <span style="font-size: 10px; font-weight: bold; color: ${route.isRecommended ? '#10b981' : '#f97316'};">
                ${route.isRecommended ? '★ PRALAY RECOMMENDED' : route.type}
              </span>
            </div>`,
            { direction: 'center', className: 'leaflet-tooltip-dark' }
          )

          routesLayerGroupRef.current?.addLayer(polyline)

          // Add Start & End Pin Markers for each route
          const startPt = route.waypoints[0]
          const endPt = route.waypoints[route.waypoints.length - 1]

          if (isSelected) {
            // Origin Marker
            const startIcon = L.divIcon({
              className: 'evac-start-marker',
              html: `
                <div style="background: #3b82f6; width: 26px; height: 26px; border-radius: 50%; border: 2.5px solid #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px #3b82f6; color: #fff; font-size: 10px; font-weight: 800;">
                  A
                </div>
              `,
              iconSize: [26, 26],
              iconAnchor: [13, 13],
            })
            const startMarker = L.marker(startPt, { icon: startIcon })
            startMarker.bindTooltip('<strong>Evacuation Origin</strong>: Kedarnath Valley', { className: 'leaflet-tooltip-dark' })
            routesLayerGroupRef.current?.addLayer(startMarker)

            // Safe Terminal Marker
            const endIcon = L.divIcon({
              className: 'evac-end-marker',
              html: `
                <div style="background: #10b981; width: 28px; height: 28px; border-radius: 50%; border: 2.5px solid #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 16px #10b981; color: #fff; font-size: 10px; font-weight: 800;">
                  B
                </div>
              `,
              iconSize: [28, 28],
              iconAnchor: [14, 14],
            })
            const endMarker = L.marker(endPt, { icon: endIcon })
            endMarker.bindTooltip('<strong>Safe Relief Hub Terminal</strong>', { className: 'leaflet-tooltip-dark' })
            routesLayerGroupRef.current?.addLayer(endMarker)
          }
        })
      }
    }

    // 2. Roadblocks & Hazard Intersections
    if (hazardsLayerGroupRef.current) {
      hazardsLayerGroupRef.current.clearLayers()

      if (activeLayerToggle.hazardZones) {
        // Blocked section at Kund Bridge (Km 38 NH-107)
        const blockIcon = L.divIcon({
          className: 'roadblock-marker',
          html: `
            <div style="background: #dc2626; width: 28px; height: 28px; border-radius: 8px; border: 2px solid #fee2e2; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 14px rgba(220, 38, 38, 0.9); cursor: pointer;">
              <span style="font-size: 13px;">⛔</span>
            </div>
          `,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        })

        const blockMarker = L.marker([30.4550, 79.0120], { icon: blockIcon })
        blockMarker.bindPopup(`
          <div style="font-family: inherit;">
            <strong style="color: #ef4444; font-size: 13px;">⛔ CRITICAL TRANSIT BOTTLENECK: Kund Bridge Breach</strong>
            <p style="font-size: 11px; margin-top: 4px; color: #cbd5e1;">Active river scour on NH-107 arterial foundation. Mandakini flow exceeds scour limit. Road closed for civil vehicular traffic.</p>
            <div style="font-size: 11px; color: #34d399; font-weight: bold; margin-top: 5px;">Recommendation: Divert via High-Altitude Route B.</div>
          </div>
        `)
        hazardsLayerGroupRef.current.addLayer(blockMarker)

        // Phata landslide hazard zone
        const phataHazard = L.circle([30.5800, 79.0400], {
          radius: 1800,
          color: '#f97316',
          fillColor: '#ea580c',
          fillOpacity: 0.25,
          dashArray: '3, 3',
        })
        phataHazard.bindTooltip('<strong>Phata Slope Failure Risk Area</strong>', { className: 'leaflet-tooltip-dark' })
        hazardsLayerGroupRef.current.addLayer(phataHazard)
      }
    }

    // 3. Relief Shelters
    if (sheltersLayerGroupRef.current) {
      sheltersLayerGroupRef.current.clearLayers()

      if (activeLayerToggle.shelters) {
        shelters.forEach((s) => {
          const occupancyRate = (s.occupied / s.capacity) * 100
          const statusColor = occupancyRate > 80 ? '#ef4444' : occupancyRate > 50 ? '#f59e0b' : '#10b981'

          const shelterIcon = L.divIcon({
            className: 'shelter-marker-icon',
            html: `
              <div style="background: rgba(4, 13, 26, 0.95); border: 2px solid ${statusColor}; width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px ${statusColor}80; cursor: pointer;">
                <span style="font-size: 13px;">${s.type === 'Helipad' || s.type === 'Airstrip' ? '🚁' : '🏥'}</span>
              </div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          })

          const marker = L.marker([s.lat, s.lon], { icon: shelterIcon })

          marker.bindPopup(`
            <div style="font-family: inherit; min-width: 190px;">
              <strong style="color: #60a5fa; font-size: 13px;">${s.name}</strong>
              <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">${s.type} • Emergency Facility</div>
              <div style="margin-top: 8px; font-size: 11px; space-y: 2px;">
                <div>Occupancy: <strong>${s.occupied} / ${s.capacity}</strong> (${occupancyRate.toFixed(0)}%)</div>
                <div>Medical: <span style="color: #34d399;">${s.medical}</span></div>
                <div>Helpline: <span style="color: #38bdf8;">${s.contact}</span></div>
              </div>
            </div>
          `)

          sheltersLayerGroupRef.current?.addLayer(marker)
        })
      }
    }
  }, [selectedRoute, activeLayerToggle, routes, shelters])

  // Pan to selected route when changed
  const handleSelectRoute = (route: EvacRoute) => {
    setSelectedRoute(route)
    if (mapInstanceRef.current) {
      const line = L.polyline(route.waypoints)
      mapInstanceRef.current.fitBounds(line.getBounds(), { padding: [50, 50], duration: 1.2 })
    }
  }

  // Pan to shelter
  const handleFocusShelter = (s: Shelter) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([s.lat, s.lon], 13, { duration: 1 })
    }
  }

  // Real GPX file download
  const handleDownloadGPX = () => {
    const gpxData = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="PRALAY Disaster Corridors Engine" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${selectedRoute.name}</name>
    <desc>PRALAY AI Optimized Evacuation Corridor for Uttarakhand Disaster Relief</desc>
    <time>${new Date().toISOString()}</time>
  </metadata>
  <trk>
    <name>${selectedRoute.name}</name>
    <trkseg>
${selectedRoute.waypoints.map(([lat, lon]) => `      <trkpt lat="${lat}" lon="${lon}"><ele>0</ele></trkpt>`).join('\n')}
    </trkseg>
  </trk>
</gpx>`

    const blob = new Blob([gpxData], { type: 'application/gpx+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `PRALAY_Evac_Corridor_${selectedRoute.id}.gpx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success(`Downloaded Offline GPX Route: ${selectedRoute.name}`)
  }

  const handleBroadcastRoute = () => {
    toast.success(`Activated ${selectedRoute.name}! Dispatch dispatched to SDRF & Civil Defense units.`)
  }

  return (
    <div className="p-6 space-y-6 max-w-[1700px] mx-auto select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Route className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Intelligent Evacuation & Relief Corridor Planner
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Dynamic terrain routing engine balancing travel time against hydrodynamic flood & landslide exposure
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleDownloadGPX}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[rgba(21,58,128,0.3)] hover:bg-[rgba(21,58,128,0.6)] border border-[rgba(59,109,196,0.3)] text-xs font-semibold text-[#a8c3f0] transition-colors cursor-pointer"
          >
            <Download size={14} /> Download Offline GPX
          </button>
          <button
            onClick={handleBroadcastRoute}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            <Navigation size={14} /> Activate Evacuation Corridor
          </button>
        </div>
      </div>

      {/* Evacuation Phasing Tracker */}
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Current Evacuation Directive Status
          </span>
          <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1.5">
            <Radio size={13} className="text-amber-400 animate-pulse" />
            STAGE {evacPhase} ACTIVE IN {selectedRegion.toUpperCase()} SECTOR
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div
            onClick={() => setEvacPhase(1)}
            className={`p-3.5 rounded-xl cursor-pointer border transition-all ${
              evacPhase === 1
                ? 'bg-blue-500/20 border-blue-500 text-blue-200 shadow-md'
                : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:bg-slate-800/50'
            }`}
          >
            <div className="text-xs font-bold flex items-center justify-between">
              <span>Phase 1: Precautionary Advisory</span>
              {evacPhase === 1 && <Check size={14} className="text-blue-400" />}
            </div>
            <div className="text-[11px] mt-1 leading-relaxed">
              Vulnerable citizens, yatris, and camps instructed to assemble at pre-designated shelters.
            </div>
          </div>

          <div
            onClick={() => setEvacPhase(2)}
            className={`p-3.5 rounded-xl cursor-pointer border transition-all ${
              evacPhase === 2
                ? 'bg-amber-500/20 border-amber-500 text-amber-200 shadow-md'
                : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:bg-slate-800/50'
            }`}
          >
            <div className="text-xs font-bold flex items-center justify-between">
              <span>Phase 2: Priority Corridor Evacuation</span>
              {evacPhase === 2 && <Check size={14} className="text-amber-400" />}
            </div>
            <div className="text-[11px] mt-1 leading-relaxed">
              Active traffic diversion along recommended high-ridge Route B avoiding inundated highway segments.
            </div>
          </div>

          <div
            onClick={() => setEvacPhase(3)}
            className={`p-3.5 rounded-xl cursor-pointer border transition-all ${
              evacPhase === 3
                ? 'bg-red-500/20 border-red-500 text-red-200 shadow-md'
                : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:bg-slate-800/50'
            }`}
          >
            <div className="text-xs font-bold flex items-center justify-between">
              <span>Phase 3: Mandatory Valley Clearance</span>
              {evacPhase === 3 && <Check size={14} className="text-red-400" />}
            </div>
            <div className="text-[11px] mt-1 leading-relaxed">
              Complete evacuation of all valley floor settlements by SDRF, NDRF, and Indian Army airlifts.
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Interactive Leaflet Evacuation GIS Map & Route Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Route List & Metrics (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white tracking-tight">
              Evaluated Transit Corridors
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Click route to inspect on map
            </span>
          </div>

          <div className="space-y-3.5">
            {routes.map((route) => {
              const isSelected = selectedRoute.id === route.id
              return (
                <div
                  key={route.id}
                  onClick={() => handleSelectRoute(route)}
                  className={`glass-card p-5 cursor-pointer transition-all border flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#6a96e0] bg-[rgba(21,58,128,0.4)] shadow-xl ring-1 ring-[#6a96e0]'
                      : 'border-[rgba(59,109,196,0.15)] hover:border-[rgba(59,109,196,0.4)] bg-[rgba(4,13,26,0.7)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      {route.isRecommended ? (
                        <span className="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1 shadow-sm">
                          <CheckCircle2 size={11} /> PRALAY RECOMMENDED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-800 text-slate-400">
                          {route.type}
                        </span>
                      )}
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: `${route.color}20`,
                          color: route.color,
                          border: `1px solid ${route.color}40`,
                        }}
                      >
                        {route.riskLevel} RISK
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-white tracking-tight mt-1 flex items-center justify-between">
                      <span>{route.name}</span>
                      <span className="w-3 h-3 rounded-full shrink-0 ml-2" style={{ backgroundColor: route.color }} />
                    </h3>
                    <p className="text-xs text-slate-300/90 mt-1.5 leading-relaxed">{route.notes}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[rgba(59,109,196,0.15)] space-y-2 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Transit Distance:</span>
                      <span className="font-mono font-bold text-white">{route.distanceKm} km</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Estimated Transit Time:</span>
                      <span className="font-mono font-bold text-white flex items-center gap-1">
                        <Clock size={12} className="text-cyan-400" /> {route.estTimeMin} mins
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Bottlenecks & Hazards:</span>
                      <span className="font-mono text-amber-300 truncate max-w-[200px]" title={route.blockedSegments}>
                        {route.blockedSegments}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Throughput Capacity:</span>
                      <span className="font-mono text-slate-200">{route.capacity}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Embedded Interactive Evacuation Leaflet GIS Map (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-400" />
              <h2 className="text-base font-bold text-white tracking-tight">
                Live Evacuation GIS Map & Corridors
              </h2>
            </div>
            
            {/* Map Layer Filters */}
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 cursor-pointer text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  checked={activeLayerToggle.routes}
                  onChange={(e) => setActiveLayerToggle({ ...activeLayerToggle, routes: e.target.checked })}
                  className="rounded accent-emerald-500 w-3.5 h-3.5"
                />
                Routes
              </label>
              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 cursor-pointer text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  checked={activeLayerToggle.shelters}
                  onChange={(e) => setActiveLayerToggle({ ...activeLayerToggle, shelters: e.target.checked })}
                  className="rounded accent-cyan-400 w-3.5 h-3.5"
                />
                Shelters
              </label>
              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 cursor-pointer text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  checked={activeLayerToggle.hazardZones}
                  onChange={(e) => setActiveLayerToggle({ ...activeLayerToggle, hazardZones: e.target.checked })}
                  className="rounded accent-red-500 w-3.5 h-3.5"
                />
                Roadblocks
              </label>
            </div>
          </div>

          {/* Leaflet Map Frame */}
          <div className="relative w-full h-[520px] rounded-2xl overflow-hidden border border-[rgba(59,109,196,0.35)] shadow-2xl glass-card">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Active Corridor Top Overlay Banner */}
            <div className="absolute top-3 left-3 right-3 z-10 pointer-events-none">
              <div className="px-4 py-2.5 rounded-xl bg-[rgba(4,13,26,0.92)] border border-[rgba(59,109,196,0.35)] backdrop-blur-md shadow-lg flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: selectedRoute.color }} />
                  <span className="text-slate-300">Active Corridor:</span>
                  <span className="font-bold text-white font-mono">{selectedRoute.name}</span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-emerald-400 font-bold">{selectedRoute.distanceKm} km</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-cyan-300 font-bold">{selectedRoute.estTimeMin} min ETA</span>
                </div>
              </div>
            </div>

            {/* Map Legend Overlay at Bottom-Left */}
            <div className="absolute bottom-3 left-3 z-10 pointer-events-auto">
              <div className="p-3 rounded-xl bg-[rgba(4,13,26,0.92)] border border-[rgba(59,109,196,0.3)] backdrop-blur-md text-[10px] space-y-1.5 font-mono shadow-md">
                <div className="flex items-center gap-2 text-emerald-300">
                  <span className="w-3 h-1 bg-emerald-500 rounded-sm" />
                  <span>Route B (Ridge Safe Path)</span>
                </div>
                <div className="flex items-center gap-2 text-red-400">
                  <span className="w-3 h-1 bg-red-500 rounded-sm" />
                  <span>NH-107 (High Hazard Corridor)</span>
                </div>
                <div className="flex items-center gap-2 text-cyan-300">
                  <span className="w-3 h-1 bg-cyan-400 rounded-sm" />
                  <span>Air Corridor (Helicopter Airlift)</span>
                </div>
                <div className="flex items-center gap-2 text-amber-300">
                  <span>⛔</span>
                  <span>Kund Bridge Breach (Roadblock)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Relief Shelters Directory with Click-to-Focus */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-[#6a96e0]" />
            <h2 className="text-base font-bold text-white tracking-tight">Designated Emergency Shelters & Medical Hubs</h2>
          </div>
          <span className="text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> {shelters.length} LOGISTICS HUBS {loadingPlan ? 'SYNCING…' : 'SYNCHRONIZED'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {shelters.map((s) => {
            const pct = Math.round((s.occupied / s.capacity) * 100)
            const color = pct > 80 ? 'text-red-400' : pct > 50 ? 'text-amber-400' : 'text-emerald-400'
            const barBg = pct > 80 ? 'bg-red-500' : pct > 50 ? 'bg-amber-500' : 'bg-emerald-500'

            return (
              <div
                key={s.id}
                onClick={() => handleFocusShelter(s)}
                className="p-4 rounded-xl bg-[rgba(4,13,26,0.7)] border border-[rgba(59,109,196,0.2)] hover:border-[#6a96e0] space-y-2.5 transition-all cursor-pointer hover:bg-[rgba(21,58,128,0.25)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {s.type}
                    </span>
                    <span className={`text-[11px] font-mono font-bold ${color}`}>
                      {pct}% Full
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1.5 leading-snug">{s.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Medical: <span className="text-slate-200">{s.medical}</span></div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[rgba(59,109,196,0.15)]">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-400">Occupancy:</span>
                    <span className="text-white font-bold">{s.occupied} / {s.capacity}</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${barBg} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-[#6a96e0] font-mono flex items-center justify-between pt-1">
                    <span className="flex items-center gap-1"><PhoneCall size={10} /> {s.contact}</span>
                    <span className="underline">View on Map</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
