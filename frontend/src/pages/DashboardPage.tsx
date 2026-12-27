import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  ShieldAlert, Droplets, Waves, Mountain, Users,
  ArrowUpRight, RefreshCw, Radio, Activity, AlertTriangle,
  TrendingUp, Compass, ShieldCheck, ChevronRight, Zap, BellRing, Eye
} from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { dashboardApi } from '../services/api'
import { useAppStore } from '../store/store'
import { getRiskColor } from '../utils/helpers'
import toast from 'react-hot-toast'

const REGIONS = [
  { code: 'rudraprayag', name: 'Rudraprayag', river: 'Mandakini', baseRisk: 82.5, level: 'CRITICAL' },
  { code: 'kedarnath', name: 'Kedarnath', river: 'Mandakini', baseRisk: 74.0, level: 'HIGH' },
  { code: 'chamoli', name: 'Chamoli', river: 'Alaknanda', baseRisk: 61.2, level: 'HIGH' },
  { code: 'joshimath', name: 'Joshimath', river: 'Dhauliganga', baseRisk: 58.0, level: 'ELEVATED' },
  { code: 'uttarkashi', name: 'Uttarkashi', river: 'Bhagirathi', baseRisk: 43.8, level: 'MODERATE' },
]

const HOURLY_TIMELINE = [
  { time: '00:00', rainfall: 12, riverLevel: 618.2, landslideRisk: 35 },
  { time: '03:00', rainfall: 24, riverLevel: 619.0, landslideRisk: 42 },
  { time: '06:00', rainfall: 45, riverLevel: 620.5, landslideRisk: 56 },
  { time: '09:00', rainfall: 78, riverLevel: 622.1, landslideRisk: 74 },
  { time: '12:00', rainfall: 92, riverLevel: 623.4, landslideRisk: 85 },
  { time: '15:00', rainfall: 86, riverLevel: 623.8, landslideRisk: 88 },
  { time: '18:00', rainfall: 64, riverLevel: 622.9, landslideRisk: 79 },
  { time: '21:00', rainfall: 48, riverLevel: 621.7, landslideRisk: 68 },
]

const RIVER_STATIONS = [
  { name: 'Mandakini @ Rudraprayag', current: 623.8, warning: 621.0, danger: 624.5, trend: 'RISING', status: 'ALERT' },
  { name: 'Alaknanda @ Chamoli', current: 1148.2, warning: 1147.0, danger: 1150.0, trend: 'RISING', status: 'WARNING' },
  { name: 'Bhagirathi @ Uttarkashi', current: 1120.4, warning: 1122.0, danger: 1125.0, trend: 'STABLE', status: 'NORMAL' },
  { name: 'Dhauliganga @ Joshimath', current: 1880.6, warning: 1882.0, danger: 1886.0, trend: 'FALLING', status: 'NORMAL' },
]

interface RegionCard {
  code: string
  name: string
  river: string
  baseRisk: number
  level: string
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { selectedRegion, setSelectedRegion } = useAppStore()
  const [loading, setLoading] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState('Real-Time')
  const [stale, setStale] = useState(false)
  const [regionCards, setRegionCards] = useState<RegionCard[]>(REGIONS)
  const [topAlertTitle, setTopAlertTitle] = useState<string | null>(null)

  // Dynamic state that can be filled from API or fall back cleanly
  const [data, setData] = useState({
    pralay_risk_index: 82.5,
    average_risk_index: 63.9,
    risk_level: 'CRITICAL',
    active_alerts: 4,
    critical_alerts: 2,
    high_risk_zones: 3,
    population_at_risk: 148500,
    rainfall_intensity_24h: 118.4,
    river_level: 623.8,
    river_trend: 'RISING',
    river_name: 'Mandakini',
    soil_saturation: 87.2,
    flood_probability: 0.84,
    landslide_probability: 0.79,
  })

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await dashboardApi.get()
      const d = res?.data ?? {}
      // KPI fields may live at top level or nested under kpis/metrics/summary
      const src: any = { ...(d.kpis ?? {}), ...(d.metrics ?? {}), ...(d.summary ?? {}), ...d }
      setData((prev) => ({
        ...prev,
        pralay_risk_index: Number(src.pralay_risk_index ?? src.risk_index ?? prev.pralay_risk_index),
        average_risk_index: Number(src.average_risk_index ?? src.avg_risk ?? prev.average_risk_index),
        risk_level: String(src.risk_level ?? prev.risk_level).toUpperCase(),
        active_alerts: Number(src.active_alerts ?? src.alerts_count ?? prev.active_alerts),
        critical_alerts: Number(src.critical_alerts ?? prev.critical_alerts),
        high_risk_zones: Number(src.high_risk_zones ?? src.high_risk_regions_count ?? prev.high_risk_zones),
        population_at_risk: Number(src.population_at_risk ?? prev.population_at_risk),
        rainfall_intensity_24h: Number(src.rainfall_intensity_24h ?? src.rainfall_24h ?? prev.rainfall_intensity_24h),
        river_level: Number(src.river_level ?? prev.river_level),
        river_trend: String(src.river_trend ?? prev.river_trend).toUpperCase(),
        river_name: String(src.river_name ?? prev.river_name),
        soil_saturation: Number(src.soil_saturation ?? prev.soil_saturation),
        flood_probability: Number(src.flood_probability ?? prev.flood_probability),
        landslide_probability: Number(src.landslide_probability ?? prev.landslide_probability),
      }))

      // Region cards from regions_summary / high_risk_regions
      const summary: any[] = Array.isArray(d.regions_summary)
        ? d.regions_summary
        : Array.isArray(d.high_risk_regions) ? d.high_risk_regions : []
      if (summary.length) {
        setRegionCards(summary.map((r: any) => {
          const code = String(r.code ?? r.region_code ?? r.id ?? '')
          const fallback = REGIONS.find((x) => x.code === code)
          return {
            code,
            name: r.name ?? r.region_name ?? fallback?.name ?? code.toUpperCase(),
            river: r.river ?? fallback?.river ?? '—',
            baseRisk: Number(r.risk_index ?? r.overall_score ?? r.pralay_risk_index ?? r.base_risk ?? 0),
            level: String(r.risk_level ?? 'MODERATE').toUpperCase(),
          }
        }))
      }

      const alerts: any[] = Array.isArray(d.top_alerts) ? d.top_alerts : []
      setTopAlertTitle(alerts.length ? String(alerts[0]?.title ?? alerts[0]?.description ?? '') : null)

      // Only mark fresh on success
      setLastRefreshed(new Date().toLocaleTimeString())
      setStale(false)
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Dashboard API unavailable — showing last known data (stale)')
      setStale(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void loadData() })
    return () => { active = false }
  }, [selectedRegion])

  const currentRegionMeta = regionCards.find((r) => r.code === selectedRegion) || REGIONS.find((r) => r.code === selectedRegion) || REGIONS[0]

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Top Threat Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[rgba(239,68,68,0.2)] via-[rgba(249,115,22,0.15)] to-[rgba(7,20,40,0.8)] border border-[rgba(239,68,68,0.3)] p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex items-center justify-center w-12 h-12 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-widest font-bold text-red-400 font-mono">
                  THREAT LEVEL {data.risk_level}
                </span>
                {stale && (
                  <span className="px-2 py-0.5 text-[10px] rounded bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold">STALE DATA</span>
                )}
                <span className="px-2 py-0.5 text-[10px] rounded bg-red-500/30 text-red-200 border border-red-500/40 font-semibold">STAGE 3 ALERT</span>
              </div>
              <h1 className="text-xl font-bold text-white tracking-tight mt-0.5">
                Mandakini River Basin Cloudburst & Slope Failure Threat
              </h1>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                {topAlertTitle
                  ? `Latest alert: ${topAlertTitle}`
                  : 'Extreme rainfall detected in Rudraprayag & Kedarnath catchment. Heightened risk of debris flow along NH-107 corridor.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Region selector pills */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[rgba(4,13,26,0.8)] border border-[rgba(59,109,196,0.3)]">
              {regionCards.map((r) => (
                <button
                  key={r.code}
                  onClick={() => setSelectedRegion(r.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    selectedRegion === r.code
                      ? 'bg-[rgba(21,58,128,0.8)] text-[#a8c3f0] shadow-sm border border-[rgba(59,109,196,0.5)]'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>

            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[rgba(21,58,128,0.3)] hover:bg-[rgba(21,58,128,0.6)] text-[#6a96e0] border border-[rgba(59,109,196,0.3)] text-xs font-medium transition-colors"
              title="Refresh telemetry"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{lastRefreshed}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Metric 1: PRALAY Risk Index */}
        <motion.div
          whileHover={{ y: -2 }}
          className="glass-card p-4 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">PRALAY Risk Index</span>
            <ShieldAlert size={16} className="text-red-400" />
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight font-['Outfit']">
                {data.pralay_risk_index}
              </span>
              <span className="text-xs text-slate-400 font-mono">/ 100</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">
                {data.risk_level}
              </span>
              <span className="text-[11px] text-red-400 flex items-center">
                <ArrowUpRight size={12} /> +14.2% 3h
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-800/80 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-red-500 rounded-full"
              style={{ width: `${data.pralay_risk_index}%` }}
            />
          </div>
        </motion.div>

        {/* Metric 2: Active Alerts */}
        <motion.div
          whileHover={{ y: -2 }}
          onClick={() => navigate('/alerts')}
          className="glass-card p-4 cursor-pointer hover:border-[rgba(249,115,22,0.4)] transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">Active Alerts</span>
            <BellRing size={16} className="text-amber-400" />
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight font-['Outfit']">
                {data.active_alerts}
              </span>
              <span className="text-xs text-amber-400 font-medium">({data.critical_alerts} Critical)</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
              <span>View dispatch queue</span>
              <ChevronRight size={12} />
            </div>
          </div>
          <span className="text-[10px] text-amber-300 font-mono tracking-wider">CAP XML BROADCASTING</span>
        </motion.div>

        {/* Metric 3: Population at Risk */}
        <motion.div
          whileHover={{ y: -2 }}
          className="glass-card p-4 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">Vulnerable Pop.</span>
            <Users size={16} className="text-blue-400" />
          </div>
          <div className="my-3">
            <div className="text-2xl font-extrabold text-white tracking-tight font-['Outfit']">
              {data.population_at_risk.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Across 12 pilgrim corridors
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-blue-400 font-mono">
            <span>● 42 SDRF Units Ready</span>
          </div>
        </motion.div>

        {/* Metric 4: 24h Rainfall */}
        <motion.div
          whileHover={{ y: -2 }}
          className="glass-card p-4 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">24h Rainfall</span>
            <Droplets size={16} className="text-cyan-400" />
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight font-['Outfit']">
                {data.rainfall_intensity_24h}
              </span>
              <span className="text-xs text-cyan-400 font-mono">mm</span>
            </div>
            <div className="text-[11px] text-cyan-300 font-medium mt-1">
              Peak: 38.5 mm/hr (Cloudburst)
            </div>
          </div>
          <div className="w-full bg-slate-800/80 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
              style={{ width: `${Math.min(100, (data.rainfall_intensity_24h / 150) * 100)}%` }}
            />
          </div>
        </motion.div>

        {/* Metric 5: River Level */}
        <motion.div
          whileHover={{ y: -2 }}
          className="glass-card p-4 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">{data.river_name} River</span>
            <Waves size={16} className="text-indigo-400" />
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight font-['Outfit']">
                {data.river_level}
              </span>
              <span className="text-xs text-indigo-400 font-mono">m MSL</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-red-400 font-semibold mt-1">
              <ArrowUpRight size={12} /> +2.8m above warning mark
            </div>
          </div>
          <span className="text-[10px] text-red-400 font-mono">CREST SURGE EXPECTED +2H</span>
        </motion.div>

        {/* Metric 6: Soil Saturation */}
        <motion.div
          whileHover={{ y: -2 }}
          className="glass-card p-4 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold tracking-wider uppercase">Soil Saturation</span>
            <Mountain size={16} className="text-emerald-400" />
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight font-['Outfit']">
                {data.soil_saturation}%
              </span>
            </div>
            <div className="text-[11px] text-amber-300 font-medium mt-1">
              Landslide trigger: &gt; 80%
            </div>
          </div>
          <div className="w-full bg-slate-800/80 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 rounded-full"
              style={{ width: `${data.soil_saturation}%` }}
            />
          </div>
        </motion.div>
      </div>

      {/* Main Charts & Hazard Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Real-time Threat Evolution Forecast */}
        <div className="glass-card p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-[#6a96e0]" />
                <h2 className="text-base font-bold text-white tracking-tight">
                  Catchment Hazard Evolution (24-Hour Timeline)
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Coupled precipitation, river crest progression, and calculated slope instability
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Rainfall (mm)
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Landslide Risk (%)
              </span>
            </div>
          </div>

          <div className="h-72 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={HOURLY_TIMELINE} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 11 }} />
                <YAxis stroke="#475569" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#071428',
                    borderColor: 'rgba(59,109,196,0.4)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Area type="monotone" dataKey="rainfall" stroke="#22d3ee" strokeWidth={2} fillOpacity={1} fill="url(#rainGrad)" />
                <Area type="monotone" dataKey="landslideRisk" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#riskGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[rgba(59,109,196,0.15)]">
            <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Peak Inundation Window</span>
              <span className="text-sm font-bold text-white mt-1 block">14:00 - 17:30 IST Today</span>
            </div>
            <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Critical Choke Point</span>
              <span className="text-sm font-bold text-amber-300 mt-1 block">NH-107 Km 46 (Sonprayag)</span>
            </div>
            <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Recommended Action</span>
              <span className="text-sm font-bold text-red-300 mt-1 block">Traffic Diversion to Ridge Route</span>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Pilot Sector Status Matrix */}
        <div className="glass-card p-5 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <Compass size={18} className="text-[#6a96e0]" /> Pilot District Watch
              </h2>
              <span className="text-[10px] font-mono text-[#6a96e0] bg-[rgba(21,58,128,0.3)] px-2 py-0.5 rounded border border-[rgba(59,109,196,0.3)]">
                {regionCards.length} REGIONS
              </span>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Real-time multi-hazard assessment across Uttarakhand pilot monitoring zones.
            </p>

            <div className="space-y-2.5">
              {regionCards.map((r) => {
                const color = getRiskColor(r.level)
                const isSelected = selectedRegion === r.code
                return (
                  <div
                    key={r.code}
                    onClick={() => setSelectedRegion(r.code)}
                    className={`p-3 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-[rgba(21,58,128,0.4)] border-[#6a96e0]/60 shadow-sm'
                        : 'bg-[rgba(4,13,26,0.5)] border-[rgba(59,109,196,0.15)] hover:border-[rgba(59,109,196,0.35)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        <span className="text-sm font-bold text-white">{r.name}</span>
                        <span className="text-[11px] text-slate-400">({r.river})</span>
                      </div>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded font-bold font-mono"
                        style={{
                          backgroundColor: `${color}20`,
                          color: color,
                          border: `1px solid ${color}40`,
                        }}
                      >
                        {r.level}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-mono">
                      <span>Index Score</span>
                      <span className="text-white font-bold">{r.baseRisk} / 100</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <button
            onClick={() => navigate('/map')}
            className="w-full py-2.5 rounded-xl bg-[rgba(21,58,128,0.5)] hover:bg-[rgba(21,58,128,0.8)] border border-[rgba(59,109,196,0.4)] text-sm font-medium text-[#a8c3f0] flex items-center justify-center gap-2 transition-all mt-4"
          >
            <Eye size={15} /> Open Live GIS Map View
          </button>
        </div>
      </div>

      {/* River Gauges & Tactical Actions Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* River Stations Telemetry */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Waves size={18} className="text-cyan-400" />
              <h3 className="text-base font-bold text-white">Hydrological Station Telemetry</h3>
            </div>
            <span className="text-[10px] font-mono text-cyan-300">CWC / USGS SENSORS</span>
          </div>

          <div className="space-y-3">
            {RIVER_STATIONS.map((st) => (
              <div key={st.name} className="p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.15)] flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">{st.name}</div>
                  <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                    <span>Warning: {st.warning}m</span>
                    <span>•</span>
                    <span className="text-red-400">Danger: {st.danger}m</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold text-cyan-300 font-mono">{st.current} m</div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    st.status === 'ALERT'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                      : st.status === 'WARNING'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}>
                    {st.trend}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Emergency Dispatch & Fast Actions */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap size={18} className="text-amber-400" />
              <h3 className="text-base font-bold text-white">Emergency Response Actions</h3>
            </div>
            <span className="text-[10px] font-mono text-amber-300">MISSION CONTROL</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                toast.success('Emergency siren broadcast test initiated')
              }}
              className="p-4 rounded-xl bg-gradient-to-br from-red-500/20 to-red-600/10 border border-red-500/30 hover:border-red-500/60 text-left transition-all group"
            >
              <Radio size={20} className="text-red-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-sm font-bold text-white">Trigger CAP Warning</div>
              <div className="text-xs text-slate-400 mt-1">Broadcast SMS & Radio alerts to {currentRegionMeta.name}</div>
            </button>

            <button
              onClick={() => navigate('/simulation')}
              className="p-4 rounded-xl bg-gradient-to-br from-indigo-500/20 to-indigo-600/10 border border-indigo-500/30 hover:border-indigo-500/60 text-left transition-all group"
            >
              <Activity size={20} className="text-indigo-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-sm font-bold text-white">What-If Simulator</div>
              <div className="text-xs text-slate-400 mt-1">Model surge under +50mm cloudburst</div>
            </button>

            <button
              onClick={() => navigate('/evacuation')}
              className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 border border-emerald-500/30 hover:border-emerald-500/60 text-left transition-all group"
            >
              <ShieldCheck size={20} className="text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-sm font-bold text-white">Evacuation Routes</div>
              <div className="text-xs text-slate-400 mt-1">Review safe corridors & shelters</div>
            </button>

            <button
              onClick={() => navigate('/cascade')}
              className="p-4 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30 hover:border-amber-500/60 text-left transition-all group"
            >
              <AlertTriangle size={20} className="text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-sm font-bold text-white">Cascade Failure Map</div>
              <div className="text-xs text-slate-400 mt-1">Inspect road & power grid choke points</div>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.25)] border border-[rgba(59,109,196,0.25)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-slate-300">
                AI Inference Engine Active: <strong>XGBoost + Random Forest Ensemble v1.4</strong>
              </span>
            </div>
            <button onClick={() => navigate('/health')} className="text-xs text-[#6a96e0] hover:underline font-mono">
              Diagnostics →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
