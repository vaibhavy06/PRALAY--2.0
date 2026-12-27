import { useState, useEffect } from 'react'
import {
  TrendingUp, CloudRain, Thermometer, Gauge, Calendar, Droplets
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts'
import { useAppStore } from '../store/store'
import { weatherApi } from '../services/api'
import toast from 'react-hot-toast'

const FORECAST_SERIES = [
  { time: 'Now', rain: 38, riverSurge: 1.2, cloudburstIndex: 65 },
  { time: '+3h', rain: 62, riverSurge: 2.1, cloudburstIndex: 82 },
  { time: '+6h', rain: 95, riverSurge: 2.9, cloudburstIndex: 94 },
  { time: '+12h', rain: 84, riverSurge: 3.4, cloudburstIndex: 88 },
  { time: '+24h', rain: 45, riverSurge: 2.7, cloudburstIndex: 60 },
  { time: '+48h', rain: 28, riverSurge: 1.8, cloudburstIndex: 42 },
  { time: '+72h', rain: 15, riverSurge: 1.1, cloudburstIndex: 25 },
]

const DAILY_FORECAST = [
  { day: 'Today (Tue)', rain: '142 mm', maxTemp: '18°C', risk: 'CRITICAL', desc: 'Continuous Torrential Cloudbursts', riverTrend: 'Surging +3.4m' },
  { day: 'Tomorrow (Wed)', rain: '95 mm', maxTemp: '19°C', risk: 'HIGH', desc: 'Heavy Monsoon Downpours', riverTrend: 'Peak Crest' },
  { day: 'Thursday', rain: '48 mm', maxTemp: '21°C', risk: 'ELEVATED', desc: 'Scattered High-Intensity Showers', riverTrend: 'Receding Slowly' },
  { day: 'Friday', rain: '20 mm', maxTemp: '23°C', risk: 'MODERATE', desc: 'Moderate Intermittent Rain', riverTrend: 'Normalizing' },
]

export default function ForecastPage() {
  const { selectedRegion } = useAppStore()
  const [horizon, setHorizon] = useState<'24h' | '72h'>('24h')
  const [weather, setWeather] = useState<any | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoading(true) })
    // Prefer region-specific weather; fall back to current conditions endpoint
    weatherApi.get(selectedRegion)
      .catch(() => weatherApi.current())
      .then((res) => { if (!cancelled) setWeather(res.data) })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Weather API unavailable — showing demo forecast')
        setWeather(null)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [selectedRegion])

  const w: any = weather ?? {}
  const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : null }
  const pct = (v: any) => { const n = num(v); if (n == null) return null; return n <= 1 ? n * 100 : n }

  const cloudburst = pct(w.cloudburst_probability ?? w.cloudburst_prob ?? w.convective_probability)
  const pressure = num(w.pressure_hpa ?? w.barometric_pressure ?? w.pressure)
  const precipWater = num(w.precipitable_water_mm ?? w.precipitable_water)
  const freezing = num(w.freezing_level_m ?? w.freezing_level)

  // Build chart series from rainfall accumulation buckets if backend provides them
  const rainBuckets = [w.rainfall_1h, w.rainfall_3h, w.rainfall_6h, w.rainfall_24h, w.rainfall_72h]
  const hasRainSeries = rainBuckets.some((v) => num(v) != null)
  const chartSeries = hasRainSeries
    ? [
        { time: '1h', rain: num(w.rainfall_1h) ?? 0, riverSurge: 0, cloudburstIndex: cloudburst ?? 0 },
        { time: '3h', rain: num(w.rainfall_3h) ?? 0, riverSurge: 0, cloudburstIndex: cloudburst ?? 0 },
        { time: '6h', rain: num(w.rainfall_6h) ?? 0, riverSurge: 0, cloudburstIndex: cloudburst ?? 0 },
        { time: '24h', rain: num(w.rainfall_24h) ?? 0, riverSurge: 0, cloudburstIndex: cloudburst ?? 0 },
        { time: '72h', rain: num(w.rainfall_72h) ?? 0, riverSurge: 0, cloudburstIndex: cloudburst ?? 0 },
      ]
    : FORECAST_SERIES

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Hydro-Meteorological Predictive Forecast
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Coupled atmospheric Doppler radar, numerical weather models, and catchment runoff projections
          </p>
        </div>

        <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[rgba(4,13,26,0.8)] border border-[rgba(59,109,196,0.2)]">
          <button
            onClick={() => setHorizon('24h')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono ${
              horizon === '24h'
                ? 'bg-[rgba(21,58,128,0.7)] text-[#a8c3f0] border border-[rgba(59,109,196,0.4)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            24-Hour Horizon
          </button>
          <button
            onClick={() => setHorizon('72h')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono ${
              horizon === '72h'
                ? 'bg-[rgba(21,58,128,0.7)] text-[#a8c3f0] border border-[rgba(59,109,196,0.4)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            72-Hour Horizon
          </button>
        </div>
      </div>

      {/* Atmospheric Telemetry Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Cloudburst Probability</span>
            <div className="text-2xl font-extrabold text-red-400 font-['Outfit'] mt-1">
              {cloudburst != null ? `${cloudburst.toFixed(0)}%` : '—'}
            </div>
            <span className="text-[11px] text-red-400 mt-0.5 block">
              {cloudburst != null ? (cloudburst > 70 ? 'High Convective Cell' : 'Moderate') : 'No data'}
            </span>
          </div>
          <CloudRain className="w-8 h-8 text-red-400/50" />
        </div>

        <div className="glass-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Barometric Pressure</span>
            <div className="text-2xl font-extrabold text-white font-['Outfit'] mt-1">
              {pressure != null ? `${pressure.toFixed(0)} hPa` : '—'}
            </div>
            <span className="text-[11px] text-amber-400 mt-0.5 block">
              {pressure != null ? 'Observed' : 'No data'}
            </span>
          </div>
          <Gauge className="w-8 h-8 text-amber-400/50" />
        </div>

        <div className="glass-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Precipitable Water</span>
            <div className="text-2xl font-extrabold text-cyan-300 font-['Outfit'] mt-1">
              {precipWater != null ? `${precipWater.toFixed(0)} mm` : '—'}
            </div>
            <span className="text-[11px] text-cyan-300 mt-0.5 block">
              {precipWater != null ? 'Observed column moisture' : 'No data'}
            </span>
          </div>
          <Droplets className="w-8 h-8 text-cyan-400/50" />
        </div>

        <div className="glass-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Freezing Level</span>
            <div className="text-2xl font-extrabold text-white font-['Outfit'] mt-1">
              {freezing != null ? `${freezing.toLocaleString()} m` : '—'}
            </div>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              {freezing != null ? 'Observed freezing level' : 'No data'}
            </span>
          </div>
          <Thermometer className="w-8 h-8 text-blue-400/50" />
        </div>
      </div>

      {/* Main Hydrograph Forecast Chart */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              {hasRainSeries ? 'Observed Rainfall Accumulation' : 'Precipitation Intensity & River Crest Surge Forecast (Demo)'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {hasRainSeries
                ? `Rainfall accumulation buckets reported by weather service for ${selectedRegion.toUpperCase()} basin`
                : `Demo hydrograph for ${selectedRegion.toUpperCase()} basin — horizon selector is visual only; backend does not provide per-horizon series`}
              {loading ? ' • loading…' : ''}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1.5 text-cyan-400">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Rainfall (mm/hr)
            </span>
            <span className="flex items-center gap-1.5 text-indigo-400">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" /> River Surge (+m)
            </span>
          </div>
        </div>

        <div className="h-80 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="rainArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="surgeArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#818cf8" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0.0} />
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
              <Area type="monotone" dataKey="rain" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#rainArea)" />
              <Area type="monotone" dataKey="riverSurge" stroke="#818cf8" strokeWidth={2} fillOpacity={1} fill="url(#surgeArea)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4-Day Horizon Trajectory */}
      <div className="glass-card p-5 space-y-4">
        <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
          <Calendar size={18} className="text-[#6a96e0]" /> 4-Day Extended Threat Trajectory
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {DAILY_FORECAST.map((f) => (
            <div key={f.day} className="p-4 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{f.day}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold font-mono ${
                  f.risk === 'CRITICAL' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                  f.risk === 'HIGH' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' :
                  f.risk === 'ELEVATED' ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30' :
                  'bg-green-500/20 text-green-300 border border-green-500/30'
                }`}>
                  {f.risk}
                </span>
              </div>
              <div className="text-2xl font-extrabold text-cyan-300 font-mono">{f.rain}</div>
              <p className="text-xs text-slate-300">{f.desc}</p>
              <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 font-mono">
                Hydro: {f.riverTrend}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
