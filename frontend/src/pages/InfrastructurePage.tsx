import { useState, useEffect } from 'react'
import {
  Building2, Search
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { infraApi } from '../services/api'
import toast from 'react-hot-toast'

interface InfraItem {
  id: string
  name: string
  category: 'BRIDGE' | 'HIGHWAY' | 'HOSPITAL' | 'POWER' | 'DAM' | 'OTHER'
  status: 'OPERATIONAL' | 'WARNING' | 'CRITICAL' | 'INSPECTING'
  vulnerabilityScore: number
  riverBasin: string
  lat: number
  lon: number
  capacityOrLength: string
  notes: string
}

const INFRASTRUCTURE_ASSETS: InfraItem[] = [
  {
    id: 'inf_01',
    name: 'Mandakini River Highway Bridge Km 14',
    category: 'BRIDGE',
    status: 'WARNING',
    vulnerabilityScore: 78.4,
    riverBasin: 'Mandakini',
    lat: 30.291,
    lon: 78.985,
    capacityOrLength: '120m Steel Truss',
    notes: 'Pier scour sensor detects 1.4m riverbed degradation during high discharge.',
  },
  {
    id: 'inf_02',
    name: 'NH-107 Gaurikund - Sonprayag Arterial Road',
    category: 'HIGHWAY',
    status: 'CRITICAL',
    vulnerabilityScore: 89.2,
    riverBasin: 'Mandakini',
    lat: 30.630,
    lon: 79.020,
    capacityOrLength: '24 km Mountain Segment',
    notes: 'Active shooting stones and soil liquefaction reported at Km 18 cut slope.',
  },
  {
    id: 'inf_03',
    name: 'Rudraprayag District General Hospital',
    category: 'HOSPITAL',
    status: 'OPERATIONAL',
    vulnerabilityScore: 22.0,
    riverBasin: 'Mandakini (High Terrace)',
    lat: 30.288,
    lon: 78.975,
    capacityOrLength: '150 Beds / Trauma Unit',
    notes: 'Elevated 80m above flood line. Auxiliary diesel generators fueled for 72h.',
  },
  {
    id: 'inf_04',
    name: 'Kund 33/11kV Electrical Substation',
    category: 'POWER',
    status: 'WARNING',
    vulnerabilityScore: 68.5,
    riverBasin: 'Mandakini',
    lat: 30.450,
    lon: 79.010,
    capacityOrLength: '40 MVA Grid Feed',
    notes: 'Perimeter flood wall within 0.8m of river crest. Standby cutoff armed.',
  },
  {
    id: 'inf_05',
    name: 'Srinagar Hydro Dam & Spillway Gates',
    category: 'DAM',
    status: 'OPERATIONAL',
    vulnerabilityScore: 35.0,
    riverBasin: 'Alaknanda',
    lat: 30.220,
    lon: 78.780,
    capacityOrLength: '330 MW Reservoir',
    notes: 'Spillway radial gates 1-4 active. Controlled discharge of 1,200 cumecs.',
  },
  {
    id: 'inf_06',
    name: 'Joshimath Emergency Medical Center',
    category: 'HOSPITAL',
    status: 'OPERATIONAL',
    vulnerabilityScore: 42.0,
    riverBasin: 'Alaknanda',
    lat: 30.550,
    lon: 79.560,
    capacityOrLength: '60 Beds / High-Altitude Kit',
    notes: 'Foundation monitored via fiber optic strain gauges.',
  },
]

const CATEGORY_MAP: Record<string, InfraItem['category']> = {
  BRIDGE: 'BRIDGE', HIGHWAY: 'HIGHWAY', ROAD: 'HIGHWAY',
  HOSPITAL: 'HOSPITAL', POWER: 'POWER', DAM: 'DAM',
}

function mapCategory(t: any): InfraItem['category'] {
  return CATEGORY_MAP[String(t ?? '').toUpperCase()] ?? 'OTHER'
}

function mapStatus(riskLevel: any, isOperational: any): InfraItem['status'] {
  if (isOperational === false) return 'CRITICAL'
  const s = String(riskLevel ?? '').toUpperCase()
  if (s === 'CRITICAL' || s === 'HIGH') return 'CRITICAL'
  if (s === 'WARNING' || s === 'MODERATE' || s === 'ELEVATED') return 'WARNING'
  if (s === 'LOW') return 'OPERATIONAL'
  return isOperational === true ? 'OPERATIONAL' : 'WARNING'
}

function normScore(v: any): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return 0
  return Math.round(n <= 1 ? n * 100 : n)
}

function mapInfraItem(i: any, regionName: string, idx: number): InfraItem {
  return {
    id: String(i.id ?? `inf_${idx}`),
    name: i.name ?? `Infrastructure Asset ${idx + 1}`,
    category: mapCategory(i.type ?? i.category),
    status: mapStatus(i.risk_level, i.is_operational),
    vulnerabilityScore: normScore(i.vulnerability_score ?? i.vulnerability),
    riverBasin: regionName,
    lat: Number(i.lat ?? 0),
    lon: Number(i.lon ?? i.lng ?? 0),
    capacityOrLength: i.capacity != null ? String(i.capacity) : '—',
    notes: i.is_operational === false ? 'Reported non-operational' : (i.notes ?? i.description ?? 'Operational'),
  }
}

export default function InfrastructurePage() {
  const { selectedRegion } = useAppStore()
  const [filterCategory, setFilterCategory] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [assets, setAssets] = useState<InfraItem[]>(INFRASTRUCTURE_ASSETS)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoading(true) })
    infraApi.get(selectedRegion)
      .then((res) => {
        if (cancelled) return
        const data = res.data
        const list: any[] = Array.isArray(data?.infrastructure) ? data.infrastructure : (Array.isArray(data) ? data : [])
        const rn = data?.region_name ?? selectedRegion.toUpperCase()
        if (list.length) {
          setAssets(list.map((i: any, idx: number) => mapInfraItem(i, rn, idx)))
        } else {
          setAssets(INFRASTRUCTURE_ASSETS)
        }
      })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Infrastructure API unavailable — showing demo assets')
        setAssets(INFRASTRUCTURE_ASSETS)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [selectedRegion])

  const filtered = assets.filter((item) => {
    if (filterCategory !== 'ALL' && item.category !== filterCategory) return false
    if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Critical Lifeline & Infrastructure Monitoring
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time structural health, bridge scour monitoring, and power grid status across {selectedRegion.toUpperCase()}
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            {loading ? 'SYNCING…' : `${assets.length} ASSETS TRACKED`}
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[rgba(4,13,26,0.8)] border border-[rgba(59,109,196,0.2)]">
          {['ALL', 'BRIDGE', 'HIGHWAY', 'HOSPITAL', 'POWER', 'DAM', 'OTHER'].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all ${
                filterCategory === cat
                  ? 'bg-[rgba(21,58,128,0.7)] text-[#a8c3f0] border border-[rgba(59,109,196,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search bridges, roads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-[#6a96e0]"
          />
        </div>
      </div>

      {/* Asset Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className={`glass-card p-5 border-l-4 space-y-3 flex flex-col justify-between ${
              item.status === 'CRITICAL' ? 'border-l-red-500' :
              item.status === 'WARNING' ? 'border-l-amber-500' :
              'border-l-emerald-500'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                  {item.category}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                  item.status === 'CRITICAL' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                  item.status === 'WARNING' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                  'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                }`}>
                  {item.status}
                </span>
              </div>

              <h3 className="text-sm font-bold text-white tracking-tight">{item.name}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.notes}</p>
            </div>

            <div className="pt-3 border-t border-[rgba(59,109,196,0.15)] space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-400">
                <span>Basin / Terrace:</span>
                <span className="text-white">{item.riverBasin}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Spec / Capacity:</span>
                <span className="text-white">{item.capacityOrLength}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Vulnerability Score:</span>
                <span className={`font-bold ${
                  item.vulnerabilityScore > 75 ? 'text-red-400' : item.vulnerabilityScore > 50 ? 'text-amber-300' : 'text-emerald-400'
                }`}>
                  {item.vulnerabilityScore} / 100
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
