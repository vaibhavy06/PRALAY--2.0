import { useState, useEffect } from 'react'
import {
  GitBranch, ShieldCheck, Building2
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { cascadeApi } from '../services/api'
import toast from 'react-hot-toast'

interface CascadeNode {
  id: string
  tier: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | 'SYSTEMIC'
  title: string
  type: string
  probability: number
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE'
  impact: string
  timeLag: string
  mitigation: string
}

const CASCADE_CHAIN: CascadeNode[] = [
  {
    id: 'c1',
    tier: 'PRIMARY',
    title: 'Mesoscale Cloudburst Formation',
    type: 'Atmospheric Trigger',
    probability: 0.92,
    severity: 'CRITICAL',
    impact: 'Over 100mm rainfall in 60 mins over Kedarnath / Rudraprayag ridges',
    timeLag: 'T+0 Hours',
    mitigation: 'Pre-emptive evacuation sirens & automated CAP cell broadcasts',
  },
  {
    id: 'c2',
    tier: 'SECONDARY',
    title: 'Valley Slope Debris Flow & Mud Torrent',
    type: 'Geotechnical Hazard',
    probability: 0.86,
    severity: 'CRITICAL',
    impact: 'Saturated colluvium slides into Mandakini riverbed forming temporary dam',
    timeLag: 'T+1.5 Hours',
    mitigation: 'Earthmover standby teams at Sonprayag & Kund corridors',
  },
  {
    id: 'c3',
    tier: 'SECONDARY',
    title: 'River Breach & Dam-Break Wave',
    type: 'Hydrological Surge',
    probability: 0.81,
    severity: 'CRITICAL',
    impact: 'Transient debris dam breaches creating a 4.5m surge downstream',
    timeLag: 'T+2.5 Hours',
    mitigation: 'Early barrage gate opening downriver at Srinagar dam',
  },
  {
    id: 'c4',
    tier: 'TERTIARY',
    title: 'NH-107 Highway & Bridge Scour',
    type: 'Infrastructure Severance',
    probability: 0.78,
    severity: 'HIGH',
    impact: 'Two key girder bridges compromised; arterial road severed in 3 locations',
    timeLag: 'T+3.5 Hours',
    mitigation: 'Divert pilgrim traffic onto high-altitude ridge detour routes',
  },
  {
    id: 'c5',
    tier: 'SYSTEMIC',
    title: 'Electrical Substation & Telecom Blackout',
    type: 'Critical Lifeline Failure',
    probability: 0.69,
    severity: 'HIGH',
    impact: '33kV feeder lines down; 24 cellular BTS towers lose utility power',
    timeLag: 'T+5.0 Hours',
    mitigation: 'Deploy mobile emergency satellite HAM & solar generators',
  },
  {
    id: 'c6',
    tier: 'SYSTEMIC',
    title: 'Settlement Isolation & Medical Choke',
    type: 'Humanitarian Emergency',
    probability: 0.64,
    severity: 'MODERATE',
    impact: '5,000 residents cut off without road transit or ambulance access',
    timeLag: 'T+8.0 Hours',
    mitigation: 'Activate IAF / civil helipads & drone medical resupply drops',
  },
]

const TIERS: CascadeNode['tier'][] = ['PRIMARY', 'SECONDARY', 'TERTIARY', 'SYSTEMIC']

function normProb(v: any): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return 0
  return n > 1 ? Math.min(1, n / 100) : Math.max(0, Math.min(1, n))
}

function normSeverity(v: any): CascadeNode['severity'] {
  const s = String(v ?? '').toUpperCase()
  if (s === 'CRITICAL' || s === 'HIGH' || s === 'MODERATE') return s as CascadeNode['severity']
  if (s === 'WARNING' || s === 'ELEVATED') return 'HIGH'
  return 'MODERATE'
}

// Build node list from backend cascade response, deriving tier from dependency depth
function mapCascadeResponse(data: any): CascadeNode[] {
  const nodes: any[] = Array.isArray(data?.nodes) ? data.nodes : []
  if (!nodes.length) return []
  const ids = new Set(nodes.map((n: any) => String(n.id ?? n.label)))
  // dependency edges: node.dependencies[] plus edges[{from,to}] (from depends on to)
  const deps = new Map<string, Set<string>>()
  nodes.forEach((n: any) => {
    const id = String(n.id ?? n.label)
    const set = new Set<string>()
    ;(Array.isArray(n.dependencies) ? n.dependencies : []).forEach((d: any) => {
      const ds = String(d?.id ?? d?.from ?? d)
      if (ids.has(ds) && ds !== id) set.add(ds)
    })
    deps.set(id, set)
  })
  ;(Array.isArray(data?.edges) ? data.edges : []).forEach((e: any) => {
    const from = String(e.from ?? e.source)
    const to = String(e.to ?? e.target)
    if (ids.has(from) && ids.has(to) && from !== to) {
      // 'from' propagates after 'to' → from depends on to
      deps.get(from)?.add(to)
    }
  })

  const depthCache = new Map<string, number>()
  const depthOf = (id: string, seen = new Set<string>()): number => {
    if (depthCache.has(id)) return depthCache.get(id)!
    if (seen.has(id)) return 0
    seen.add(id)
    const ds = deps.get(id)
    let d = 0
    if (ds && ds.size) d = 1 + Math.max(...[...ds].map((x) => depthOf(x, seen)))
    depthCache.set(id, d)
    return d
  }

  return nodes.map((n: any, idx: number) => {
    const id = String(n.id ?? n.label ?? `c${idx}`)
    const depth = depthOf(id)
    return {
      id,
      tier: TIERS[Math.min(depth, 3)],
      title: n.label ?? n.title ?? n.name ?? `Cascade Stage ${idx + 1}`,
      type: 'Cascade Node',
      probability: normProb(n.probability),
      severity: normSeverity(n.severity),
      impact: n.description ?? n.impact ?? '—',
      timeLag: `T+${depth}`,
      mitigation: n.mitigation ?? '—',
    }
  })
}

export default function CascadePage() {
  const { selectedRegion } = useAppStore()
  const [chain, setChain] = useState<CascadeNode[]>(CASCADE_CHAIN)
  const [trigger, setTrigger] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedNode, setSelectedNode] = useState<CascadeNode>(CASCADE_CHAIN[0])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoading(true) })
    cascadeApi.get(selectedRegion)
      .then((res) => {
        if (cancelled) return
        const mapped = mapCascadeResponse(res.data)
        if (mapped.length) {
          setChain(mapped)
          setTrigger(res.data?.trigger ?? null)
          setSelectedNode(mapped[0])
        } else {
          setChain(CASCADE_CHAIN)
          setTrigger(null)
        }
      })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Cascade API unavailable — showing demo chain')
        setChain(CASCADE_CHAIN)
        setTrigger(null)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [selectedRegion])

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Multi-Hazard Disaster Cascade Propagation Modeling
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Predictive modeling of compound failures for {selectedRegion.toUpperCase()} sector: Atmospheric ➔ Geotechnical ➔ Infrastructure ➔ Lifelines
            {trigger ? ` • Trigger: ${typeof trigger === 'string' ? trigger : JSON.stringify(trigger)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-3 py-1 rounded-lg bg-red-500/20 text-red-300 border border-red-500/30 font-bold">
            {loading ? 'LOADING…' : `${chain.length} PROPAGATION TIERS IDENTIFIED`}
          </span>
        </div>
      </div>

      {/* Visual Cascade Stepper / Chain */}
      <div className="glass-card p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[rgba(59,109,196,0.2)] pb-3">
          <h2 className="text-base font-bold text-white tracking-tight">
            Hazard Sequence Timeline (T+0h to T+8h)
          </h2>
          <span className="text-xs text-slate-400 font-mono">Click any stage to view systemic vulnerability</span>
        </div>

        {/* Stepper nodes */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          {chain.map((node, idx) => {
            const isSelected = selectedNode.id === node.id
            return (
              <div
                key={node.id}
                onClick={() => setSelectedNode(node)}
                className={`p-4 rounded-xl cursor-pointer transition-all border relative flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[rgba(21,58,128,0.6)] border-[#6a96e0] shadow-lg shadow-blue-500/10'
                    : 'bg-[rgba(4,13,26,0.6)] border-[rgba(59,109,196,0.15)] hover:border-[rgba(59,109,196,0.4)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2">
                    <span>STEP {idx + 1}</span>
                    <span className="text-cyan-400 font-bold">{node.timeLag}</span>
                  </div>
                  <div className="text-xs font-bold text-white line-clamp-2">{node.title}</div>
                  <span className="text-[10px] text-slate-400 block mt-1">{node.type}</span>
                </div>

                <div className="mt-4 pt-2 border-t border-[rgba(59,109,196,0.15)] flex items-center justify-between">
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                    node.severity === 'CRITICAL' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {node.severity}
                  </span>
                  <span className="text-xs font-bold text-white font-mono">
                    {(node.probability * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Selected Stage Detail & Intervention Strategy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Node Detail */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono text-[#6a96e0] uppercase tracking-wider block">
                Selected Chain Link: {selectedNode.tier}
              </span>
              <h3 className="text-lg font-extrabold text-white mt-1">{selectedNode.title}</h3>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-slate-400 block">Propagation Probability</span>
              <span className="text-2xl font-extrabold text-red-400 font-mono">
                {(selectedNode.probability * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-[rgba(59,109,196,0.2)] space-y-2">
            <span className="text-xs font-semibold text-slate-300 block">Cascading Impact:</span>
            <p className="text-xs text-slate-300 leading-relaxed">{selectedNode.impact}</p>
          </div>

          <div className="p-4 rounded-xl bg-[rgba(21,58,128,0.25)] border border-[rgba(59,109,196,0.3)] space-y-2">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck size={16} /> Recommended Preventive Intervention:
            </span>
            <p className="text-xs text-emerald-200/90 leading-relaxed">{selectedNode.mitigation}</p>
          </div>
        </div>

        {/* Choke Point Infrastructure Matrix */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <Building2 size={18} className="text-[#6a96e0]" /> Critical Infrastructure Dependencies
            </h3>
            <span className="text-[10px] font-mono text-amber-300">VULNERABILITY INDEX</span>
          </div>

          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">NH-107 Sonprayag Road Cutting</div>
                <div className="text-[11px] text-slate-400">Single vehicular route to high pilgrimage shrine</div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-red-500/20 text-red-300 border border-red-500/30">
                CRITICAL CHOKE
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">Kund 33kV Electrical Substation</div>
                <div className="text-[11px] text-slate-400">Located in 100-year flood zone terrace</div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-orange-500/20 text-orange-300 border border-orange-500/30">
                HIGH EXPOSURE
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">Srinagar Hydro Electric Dam Reservoir</div>
                <div className="text-[11px] text-slate-400">Downstream buffer; requires coordinated spillway release</div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                BUFFER VALVE
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
