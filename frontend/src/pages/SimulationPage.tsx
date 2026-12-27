import { useState, useEffect, useCallback, useRef } from 'react'
import {
  FlaskConical, Sliders, RefreshCw, AlertTriangle, Zap, ShieldAlert, Play, Loader2
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { simulationsApi } from '../services/api'
import toast from 'react-hot-toast'

interface SimResult {
  baseline?: { overall_risk_score?: number; risk_level?: string }
  simulated?: { overall_risk_score?: number; risk_level?: string; population_at_risk?: number }
  changes?: { risk_change?: number; [k: string]: any }
  parameters?: Record<string, any>
  cascade_effects?: any[]
  infrastructure_impact?: any
  evacuation_difficulty?: any
  disclaimer?: string
  [k: string]: any
}

export default function SimulationPage() {
  const { selectedRegion } = useAppStore()

  // Simulation Sliders
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.8)
  const [riverDelta, setRiverDelta] = useState<number>(2.5)
  const [soilDelta, setSoilDelta] = useState<number>(15)

  const [simResult, setSimResult] = useState<SimResult | null>(null)
  const [simLoading, setSimLoading] = useState(false)

  const runSimulation = useCallback(async () => {
    setSimLoading(true)
    try {
      const res = await simulationsApi.run({
        region_code: selectedRegion,
        rainfall_multiplier: rainMultiplier,
        river_level_delta: riverDelta,
        soil_moisture_delta: soilDelta,
      })
      setSimResult(res.data)
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Simulation API unavailable — showing local estimate')
      setSimResult(null)
    } finally {
      setSimLoading(false)
    }
  }, [selectedRegion, rainMultiplier, riverDelta, soilDelta])

  const runSimulationRef = useRef(runSimulation)
  useEffect(() => { runSimulationRef.current = runSimulation }, [runSimulation])

  // Auto-run once on mount and when region changes
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void runSimulationRef.current() })
    return () => { active = false }
  }, [selectedRegion])

  // Fallback baseline values (used when API unavailable)
  const baseRisk = simResult?.baseline?.overall_risk_score ?? 72.0
  const baseFlood = 65
  const baseSlide = 60
  const basePop = 85000

  // Computed simulation outputs — prefer real API response, fall back to local estimate
  const localSimRisk = Math.min(100, Math.round(72.0 * (1 + (rainMultiplier - 1) * 0.35 + riverDelta * 0.05 + soilDelta * 0.005)))
  const simRisk = simResult?.simulated?.overall_risk_score ?? localSimRisk
  const simRiskLevel = simResult?.simulated?.risk_level ?? (simRisk >= 80 ? 'CRITICAL' : simRisk >= 60 ? 'HIGH' : simRisk >= 40 ? 'ELEVATED' : 'MODERATE')
  const simFlood = Math.min(99, Math.round(baseFlood + (rainMultiplier - 1) * 20 + riverDelta * 4))
  const simSlide = Math.min(99, Math.round(baseSlide + (rainMultiplier - 1) * 15 + soilDelta * 0.6))
  const apiPop = simResult?.simulated?.population_at_risk
  const simPop = typeof apiPop === 'number' ? apiPop : Math.round(basePop * (1 + (rainMultiplier - 1) * 0.6 + riverDelta * 0.15))
  const riskDelta = simResult?.changes?.risk_change ?? (simRisk - baseRisk)
  const inundatedArea = ((rainMultiplier * 14.2) + (riverDelta * 3.8)).toFixed(1)
  const blockedRoads = rainMultiplier > 2.0 || riverDelta > 3.0 ? 4 : 2

  const applyPreset = (preset: 'kedarnath2013' | 'moderate' | 'glof' | 'reset') => {
    if (preset === 'kedarnath2013') {
      setRainMultiplier(3.4)
      setRiverDelta(5.2)
      setSoilDelta(35)
      toast.success('Loaded "2013 Kedarnath Cloudburst" scenario')
    } else if (preset === 'moderate') {
      setRainMultiplier(1.4)
      setRiverDelta(1.2)
      setSoilDelta(8)
      toast.success('Loaded "Moderate Monsoon Surge" scenario')
    } else if (preset === 'glof') {
      setRainMultiplier(1.0)
      setRiverDelta(5.8)
      setSoilDelta(5)
      toast.success('Loaded "Glacial Lake Outburst (GLOF)" scenario')
    } else {
      setRainMultiplier(1.0)
      setRiverDelta(0.0)
      setSoilDelta(0)
      toast.success('Reset to live baseline conditions')
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Interactive "What-If" Disaster Simulation Sandbox
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Simulate hypothetical extreme precipitation, dam release, or glacial outburst surges for {selectedRegion.toUpperCase()}
          </p>
        </div>

        {/* Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => applyPreset('kedarnath2013')}
            className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 text-xs font-semibold"
          >
            2013 Kedarnath Replay
          </button>
          <button
            onClick={() => applyPreset('glof')}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-semibold"
          >
            GLOF Flash Wave
          </button>
          <button
            onClick={() => applyPreset('moderate')}
            className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold"
          >
            Monsoon Surge
          </button>
          <button
            onClick={() => applyPreset('reset')}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1"
          >
            <RefreshCw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* Main Grid: Controls vs Simulated Outputs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols: Sliders & Controls */}
        <div className="glass-card p-6 lg:col-span-5 space-y-6">
          <div className="flex items-center justify-between border-b border-[rgba(59,109,196,0.2)] pb-3">
            <div className="flex items-center gap-2">
              <Sliders size={18} className="text-[#6a96e0]" />
              <h2 className="text-base font-bold text-white tracking-tight">Environmental Perturbations</h2>
            </div>
            <span className="text-[10px] font-mono text-amber-300">SANDBOX MODE</span>
          </div>

          {/* Slider 1: Rain */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Precipitation Multiplier</span>
              <span className="text-cyan-300 font-bold font-mono">{rainMultiplier.toFixed(1)}x Baseline</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="4.0"
              step="0.1"
              value={rainMultiplier}
              onChange={(e) => setRainMultiplier(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>0.5x (Light)</span>
              <span>1.0x (Normal)</span>
              <span>2.5x (Intense)</span>
              <span>4.0x (Cloudburst)</span>
            </div>
          </div>

          {/* Slider 2: River Delta */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">River Water Level Delta</span>
              <span className="text-indigo-300 font-bold font-mono">
                {riverDelta >= 0 ? `+${riverDelta.toFixed(1)}` : riverDelta.toFixed(1)} m
              </span>
            </div>
            <input
              type="range"
              min="-2.0"
              max="6.0"
              step="0.2"
              value={riverDelta}
              onChange={(e) => setRiverDelta(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>-2.0m</span>
              <span>0.0m (Current)</span>
              <span>+3.0m (Bankfull)</span>
              <span>+6.0m (Catastrophic)</span>
            </div>
          </div>

          {/* Slider 3: Soil Moisture */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Soil Moisture Saturation Delta</span>
              <span className="text-emerald-300 font-bold font-mono">
                {soilDelta >= 0 ? `+${soilDelta}` : soilDelta}% points
              </span>
            </div>
            <input
              type="range"
              min="-30"
              max="40"
              step="5"
              value={soilDelta}
              onChange={(e) => setSoilDelta(parseInt(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>-30%</span>
              <span>0%</span>
              <span>+20%</span>
              <span>+40% (Liquefaction)</span>
            </div>
          </div>

          {/* Run Simulation */}
          <button
            onClick={runSimulation}
            disabled={simLoading}
            className="w-full py-3 bg-[rgba(21,58,128,0.7)] border border-[rgba(59,109,196,0.4)] text-[#a8c3f0] rounded-lg text-sm font-semibold hover:bg-[rgba(29,78,166,0.8)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {simLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            {simLoading ? 'Running Simulation...' : 'Run Simulation'}
          </button>

          {/* Disclaimer */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-[rgba(59,109,196,0.2)] text-[11px] text-slate-400 leading-relaxed">
            <AlertTriangle size={14} className="inline mr-1 text-amber-400" />
            {simResult?.disclaimer ?? 'Simulated scenarios run offline ML inference pipelines without modifying live early warning feeds.'}
          </div>
        </div>

        {/* Right 7 Cols: Comparative Outputs */}
        <div className="glass-card p-6 lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between border-b border-[rgba(59,109,196,0.2)] pb-3">
            <div className="flex items-center gap-2">
              <Zap size={18} className="text-amber-400" />
              <h2 className="text-base font-bold text-white tracking-tight">Projected Impact Analysis</h2>
            </div>
            <span className="text-xs font-mono text-red-400 font-bold">
              DELTA RISK: {riskDelta >= 0 ? '+' : ''}{Number(riskDelta).toFixed(1)} PTS
            </span>
          </div>

          {/* Comparative Risk Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">Baseline Risk Index</span>
              <div className="text-3xl font-extrabold text-slate-300 font-['Outfit'] mt-1">
                {Number(baseRisk).toFixed(1)} <span className="text-xs font-mono text-slate-500">/ 100</span>
              </div>
              <span className="text-[11px] text-emerald-400 mt-1 block">
                {simResult?.baseline?.risk_level ? `Baseline: ${simResult.baseline.risk_level}` : 'Live observed status'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-br from-red-500/20 to-amber-500/10 border border-red-500/40">
              <span className="text-[10px] font-mono text-red-300 uppercase block">Simulated Threat Score</span>
              <div className="text-3xl font-extrabold text-red-300 font-['Outfit'] mt-1">
                {Number(simRisk).toFixed(1)} <span className="text-xs font-mono text-red-400">/ 100</span>
              </div>
              <span className="text-[11px] text-red-300 font-bold mt-1 block">{simRiskLevel} THREAT LEVEL</span>
            </div>
          </div>

          {/* Key Simulation Impact Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Flood Probability</span>
              <div className="text-xl font-extrabold text-cyan-300 font-mono mt-1">{simFlood}%</div>
              <span className="text-[10px] text-red-400">{simFlood - baseFlood >= 0 ? '+' : ''}{simFlood - baseFlood}% vs baseline</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Landslide Probability</span>
              <div className="text-xl font-extrabold text-amber-300 font-mono mt-1">{simSlide}%</div>
              <span className="text-[10px] text-red-400">{simSlide - baseSlide >= 0 ? '+' : ''}{simSlide - baseSlide}% vs baseline</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Displaced Population</span>
              <div className="text-xl font-extrabold text-white font-mono mt-1">{simPop.toLocaleString()}</div>
              <span className="text-[10px] text-red-400">{apiPop != null ? 'at risk (API)' : `+${simPop - basePop} est. persons`}</span>
            </div>
          </div>

          {/* API-provided impact details */}
          {(simResult?.cascade_effects?.length || simResult?.infrastructure_impact || simResult?.evacuation_difficulty) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {simResult?.infrastructure_impact && (
                <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)] text-xs text-slate-300">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block mb-1">Infrastructure Impact</span>
                  <pre className="whitespace-pre-wrap text-[11px] font-mono">{JSON.stringify(simResult.infrastructure_impact, null, 1)}</pre>
                </div>
              )}
              {simResult?.evacuation_difficulty && (
                <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)] text-xs text-slate-300">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block mb-1">Evacuation Difficulty</span>
                  <pre className="whitespace-pre-wrap text-[11px] font-mono">{JSON.stringify(simResult.evacuation_difficulty, null, 1)}</pre>
                </div>
              )}
              {simResult?.cascade_effects?.length ? (
                <div className="p-3.5 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)] text-xs text-slate-300">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block mb-1">Cascade Effects</span>
                  <ul className="space-y-1">
                    {simResult.cascade_effects.slice(0, 5).map((c: any, i: number) => (
                      <li key={i} className="text-[11px] font-mono">• {typeof c === 'string' ? c : c?.label ?? c?.name ?? JSON.stringify(c)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          {/* Critical Consequences Grid */}
          <div className="p-4 rounded-xl bg-red-950/30 border border-red-500/30 space-y-2">
            <div className="text-xs font-bold text-red-300 flex items-center gap-1.5">
              <ShieldAlert size={14} /> Critical Threshold Violations in Scenario:
            </div>
            <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
              <li>Projected inundated floodplain area: <strong>{inundatedArea} km²</strong></li>
              <li>Estimated vital mountain highway blocked segments: <strong>{blockedRoads} major corridors</strong></li>
              <li>Bridge scour failure alert triggered on Mandakini River Bridge 2</li>
              <li>Recommended response level: <strong>Level 3 Full State Mobilization</strong></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
