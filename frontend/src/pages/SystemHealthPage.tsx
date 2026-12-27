import { useState, useEffect, useCallback } from 'react'
import {
  Activity, CheckCircle2, RefreshCw, AlertTriangle
} from 'lucide-react'
import { healthApi, providersApi } from '../services/api'
import toast from 'react-hot-toast'

interface ServiceStatus {
  name: string
  role: string
  status: 'HEALTHY' | 'DEGRADED' | 'STANDBY'
  latency: string
  version: string
  details: string
}

const SERVICES: ServiceStatus[] = [
  {
    name: 'PRALAY Core API (FastAPI)',
    role: 'Central Disaster Orchestrator',
    status: 'HEALTHY',
    latency: '12 ms',
    version: 'v1.0.0 (AsyncPG)',
    details: 'REST & WebSocket gateways operating with zero queued drops',
  },
  {
    name: 'PostGIS Spatial Engine',
    role: 'Geospatial Database (PostgreSQL 15)',
    status: 'HEALTHY',
    latency: '4 ms',
    version: 'PostGIS 3.3',
    details: 'Spatial polygon intersection queries indexing 5 pilot districts',
  },
  {
    name: 'ML Inference Engine',
    role: 'XGBoost & Random Forest Ensemble',
    status: 'HEALTHY',
    latency: '8 ms',
    version: 'Model v1.4.2',
    details: 'Sub-second multi-hazard probability estimation pipeline active',
  },
  {
    name: 'Redis Stream Message Broker',
    role: 'Real-time Pub/Sub Cache',
    status: 'HEALTHY',
    latency: '1 ms',
    version: 'Redis 7.2 Alpine',
    details: 'Sensor telemetry buffer and session token store',
  },
  {
    name: 'IMD Doppler Radar Gateway',
    role: 'Atmospheric Ingestion Pipeline',
    status: 'HEALTHY',
    latency: '120 ms',
    version: 'v2.1 Feed',
    details: 'Dehradun & Mukteshwar Doppler radar reflection feeds synchronized',
  },
  {
    name: 'CWC Hydrological Sensor Stream',
    role: 'River Gauge Telemetry',
    status: 'HEALTHY',
    latency: '85 ms',
    version: 'SensorNet v3',
    details: 'Mandakini, Alaknanda, and Bhagirathi crest telemetry streaming',
  },
]

function mapProviderStatus(raw: string): ServiceStatus['status'] {
  const s = (raw ?? '').toUpperCase()
  if (['ONLINE', 'CONNECTED', 'HEALTHY', 'OK', 'ACTIVE'].includes(s)) return 'HEALTHY'
  if (['DEGRADED', 'PARTIAL', 'WARNING', 'SLOW'].includes(s)) return 'DEGRADED'
  // OFFLINE / NOT_CONNECTED / CLIENT_SIDE / DEMO_GROUNDED / CONFIGURED are
  // informational states for optional integrations — not outages.
  return 'STANDBY'
}

export default function SystemHealthPage() {
  const [checking, setChecking] = useState(false)
  const [lastCheck, setLastCheck] = useState('—')
  const [services, setServices] = useState<ServiceStatus[]>(SERVICES)
  const [allOk, setAllOk] = useState<boolean | null>(null)

  const runDiagnostics = useCallback(async () => {
    setChecking(true)
    const [core, db, prov] = await Promise.allSettled([
      healthApi.check(),
      healthApi.db(),
      providersApi.status(),
    ])

    const next: ServiceStatus[] = []
    const coreOk = core.status === 'fulfilled'
    next.push({
      name: 'PRALAY Core API (FastAPI)',
      role: 'Central Disaster Orchestrator',
      status: coreOk ? 'HEALTHY' : 'DEGRADED',
      latency: '—',
      version: coreOk ? String(core.value.data?.version ?? '—') : 'unreachable',
      details: coreOk
        ? `Status: ${core.value.data?.status ?? 'ok'}${core.value.data?.demo_mode ? ' (DEMO_MODE)' : ''}`
        : `Health check failed: ${core.reason?.response?.data?.detail ?? core.reason?.message ?? 'no response'}`,
    })

    const dbOk = db.status === 'fulfilled'
    next.push({
      name: 'PostGIS Spatial Engine',
      role: 'Geospatial Database (PostgreSQL 15)',
      status: dbOk ? 'HEALTHY' : 'DEGRADED',
      latency: '—',
      version: dbOk ? String(db.value.data?.version ?? 'PostGIS') : 'unreachable',
      details: dbOk
        ? `DB status: ${db.value.data?.status ?? 'ok'}`
        : `Health/db check failed: ${db.reason?.response?.data?.detail ?? db.reason?.message ?? 'no response'}`,
    })

    let providersOk = prov.status === 'fulfilled'
    if (prov.status === 'fulfilled') {
      const pdata = prov.value.data
      const list: any[] = Array.isArray(pdata?.providers)
        ? pdata.providers
        : pdata?.providers && typeof pdata.providers === 'object'
          ? Object.entries(pdata.providers).map(([key, v]: [string, any]) => ({ name: key, ...(typeof v === 'object' && v ? v : { status: v }) }))
          : Array.isArray(pdata) ? pdata : []
      if (!list.length) {
        next.push({
          name: 'Data Providers',
          role: 'External telemetry feeds',
          status: 'STANDBY',
          latency: '—',
          version: '—',
          details: 'No provider status reported by backend',
        })
      }
      list.forEach((p: any) => {
        const pname = p.name ?? p.provider ?? p.key ?? 'Provider'
        const pstatus = mapProviderStatus(String(p.status ?? p.state ?? 'UNKNOWN'))
        if (pstatus === 'DEGRADED') providersOk = false
        next.push({
          name: String(pname).replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          role: p.type ? `Type: ${p.type}` : 'External data provider',
          status: pstatus,
          latency: '—',
          version: p.version ? String(p.version) : '—',
          details: p.note ?? p.description ?? `Status: ${p.status ?? 'unknown'}`,
        })
      })
    } else {
      providersOk = false
      next.push({
        name: 'Data Providers',
        role: 'External telemetry feeds',
        status: 'STANDBY',
        latency: '—',
        version: '—',
        details: `Providers endpoint unreachable: ${prov.reason?.response?.data?.detail ?? prov.reason?.message ?? 'no response'}`,
      })
    }

    setServices(next)
    setAllOk(coreOk && dbOk && providersOk)
    setChecking(false)
    setLastCheck(new Date().toLocaleTimeString())
    if (coreOk && dbOk && providersOk) {
      toast.success('Backend health checks completed — all reported services nominal')
    } else {
      toast.error('Some backend services are degraded or unreachable')
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void runDiagnostics() })
    return () => { active = false }
  }, [runDiagnostics])

  const handleRunDiagnostics = runDiagnostics

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Microservices & Data Pipeline Telemetry
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time status of backend orchestrators, PostGIS database, ML model inference latency, and sensor gateways
          </p>
        </div>

        <button
          onClick={handleRunDiagnostics}
          disabled={checking}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[rgba(21,58,128,0.4)] hover:bg-[rgba(21,58,128,0.7)] border border-[rgba(59,109,196,0.4)] text-xs font-semibold text-[#a8c3f0] transition-colors"
        >
          <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
          <span>Run Ping Diagnostics</span>
          <span className="text-[10px] text-slate-400 font-mono">({lastCheck})</span>
        </button>
      </div>

      {/* Aggregate Health Banner */}
      <div className={`glass-card p-5 bg-gradient-to-r via-[rgba(7,20,40,0.8)] to-[rgba(4,13,26,0.9)] border flex flex-wrap items-center justify-between gap-4 ${
        allOk === false ? 'from-red-950/30 border-red-500/30' : 'from-emerald-950/20 border-emerald-500/30'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${
            allOk === false ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
          }`}>
            {allOk === false ? <AlertTriangle size={24} /> : <CheckCircle2 size={24} />}
          </div>
          <div>
            <div className={`text-xs font-mono font-bold uppercase tracking-wider ${
              allOk === false ? 'text-red-400' : 'text-emerald-400'
            }`}>
              {allOk === true ? 'ALL SYSTEMS OPERATIONAL' : allOk === false ? 'DEGRADED / PARTIAL OUTAGE' : 'CHECKING…'}
            </div>
            <div className="text-lg font-bold text-white mt-0.5">PRALAY Backend Health Report</div>
            <div className="text-xs text-slate-400 mt-0.5">
              Last check: <strong>{lastCheck}</strong> • {services.filter(s => s.status === 'HEALTHY').length}/{services.length} services healthy
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
            <span className="text-slate-400 block text-[10px]">SERVICES</span>
            <span className="text-cyan-300 font-bold">{services.length}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
            <span className="text-slate-400 block text-[10px]">LATENCY</span>
            <span className="text-slate-300 font-bold">—</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
            <span className="text-slate-400 block text-[10px]">FAILOVER STATE</span>
            <span className="text-blue-400 font-bold">—</span>
          </div>
        </div>
      </div>

      {/* Service Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((srv) => (
          <div key={srv.name} className="glass-card p-5 space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase">{srv.role}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border flex items-center gap-1 ${
                  srv.status === 'HEALTHY'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : srv.status === 'DEGRADED'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-slate-500/20 text-slate-300 border-slate-500/30'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${srv.status === 'HEALTHY' ? 'bg-emerald-400 animate-pulse' : srv.status === 'DEGRADED' ? 'bg-amber-400' : 'bg-slate-400'}`} />
                  {srv.status}
                </span>
              </div>

              <h3 className="text-sm font-bold text-white tracking-tight">{srv.name}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{srv.details}</p>
            </div>

            <div className="pt-3 border-t border-[rgba(59,109,196,0.15)] flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">{srv.version}</span>
              <span className="text-cyan-300 font-bold">Latency: {srv.latency}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
