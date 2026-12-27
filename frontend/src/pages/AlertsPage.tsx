import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, AlertTriangle, Radio, Send, CheckCircle2, Users
} from 'lucide-react'
import { useAppStore } from '../store/store'
import { alertsApi } from '../services/api'
import { timeAgo } from '../utils/helpers'
import toast from 'react-hot-toast'

interface AlertItem {
  id: string
  hazard: string
  severity: string
  region: string
  regionCode: string
  probability: number
  title: string
  description: string
  action: string
  timeAgo: string
  affectedPop: string
  dispatchedChannels: string[]
}

const INITIAL_ALERTS: AlertItem[] = [
  {
    id: 'alt_001',
    hazard: 'FLOOD',
    severity: 'CRITICAL',
    region: 'Rudraprayag',
    regionCode: 'rudraprayag',
    probability: 0.88,
    title: 'MANDAKINI FLASH FLOOD EMERGENCY',
    description: 'River discharge breached 3,200 m³/s upstream of Kund. Rapid water level surge of +2.8m recorded at Rudraprayag gauge.',
    action: 'Order immediate evacuation of low-lying floodplains. Close all pedestrian bridges across Mandakini. Mobilize NDRF Battalion 4.',
    timeAgo: '12m ago',
    affectedPop: '42,000 residents',
    dispatchedChannels: ['SMS Cell Broadcast', 'Acoustic Sirens', 'SDRF Radio'],
  },
  {
    id: 'alt_002',
    hazard: 'LANDSLIDE',
    severity: 'CRITICAL',
    region: 'Kedarnath Valley',
    regionCode: 'kedarnath',
    probability: 0.84,
    title: 'DEBRIS FLOW & MASS FAILURE WARNING',
    description: 'Slopes between Gaurikund and Sonprayag exceeding 92% soil saturation threshold. High likelihood of catastrophic debris flow.',
    action: 'Halt all Char Dham pilgrim movements. Shelter pilgrims at high-altitude concrete reception centers. Clear NH-107 choke points.',
    timeAgo: '24m ago',
    affectedPop: '18,500 pilgrims',
    dispatchedChannels: ['SMS Cell Broadcast', 'Police Megaphones'],
  },
  {
    id: 'alt_003',
    hazard: 'EXTREME_RAINFALL',
    severity: 'WARNING',
    region: 'Chamoli',
    regionCode: 'chamoli',
    probability: 0.72,
    title: 'INTENSE CONVECTIVE RAIN CELL / CLOUDBURST',
    description: 'Doppler Radar confirms severe localized cloudburst formation over Alaknanda headwaters. Projected rainfall 90mm/hr.',
    action: 'Issue stay-indoors advisory. Suspend riverbed quarrying and machinery operations. Keep medical trauma centres on 1-hour standby.',
    timeAgo: '45m ago',
    affectedPop: '65,000 residents',
    dispatchedChannels: ['WhatsApp Emergency Bot', 'Local FM Radio'],
  },
  {
    id: 'alt_004',
    hazard: 'LANDSLIDE',
    severity: 'WATCH',
    region: 'Joshimath',
    regionCode: 'joshimath',
    probability: 0.65,
    title: 'SLOPE MOVEMENT & SUBSIDENCE WATCH',
    description: 'InSAR ground displacement sensors report 4.2mm lateral displacement along Ravigram ward. Continuing monsoon saturation.',
    action: 'Continuous monitoring of structural cracks. Prepare ward-level evacuation buses. Distribute emergency ration packs.',
    timeAgo: '1h ago',
    affectedPop: '12,000 residents',
    dispatchedChannels: ['Ward Council SMS'],
  },
  {
    id: 'alt_005',
    hazard: 'FLOOD',
    severity: 'ADVISORY',
    region: 'Uttarkashi',
    regionCode: 'uttarkashi',
    probability: 0.42,
    title: 'BHAGIRATHI RIVER ELEVATION ADVISORY',
    description: 'Maneri Dam upstream discharge increased to 800 cumecs. Minor rise in river levels downstream.',
    action: 'Warn tourists and riverside campers. No structural evacuation required at this stage.',
    timeAgo: '2h ago',
    affectedPop: '25,000 residents',
    dispatchedChannels: ['District Portal'],
  },
]

const SEVERITY_RANK: Record<string, number> = { CRITICAL: 0, WARNING: 1, WATCH: 2, ADVISORY: 3, INFO: 4 }

function mapBackendAlert(a: any): AlertItem {
  const prob = typeof a.probability === 'number'
    ? (a.probability <= 1 ? a.probability : a.probability / 100)
    : 0
  return {
    id: String(a.id ?? `alt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    hazard: String(a.hazard_type ?? 'UNKNOWN'),
    severity: String(a.severity ?? 'ADVISORY').toUpperCase(),
    region: a.region_name ?? a.region_code ?? 'Unknown region',
    regionCode: a.region_code ?? '',
    probability: prob,
    title: a.title ?? 'Alert',
    description: a.description ?? '',
    action: a.recommended_action ?? 'Follow local civil defense instructions.',
    timeAgo: a.created_at ? timeAgo(a.created_at) : '—',
    affectedPop: a.expected_window_hours != null ? `~${a.expected_window_hours}h window` : '—',
    dispatchedChannels: a.status ? [`Status: ${a.status}`] : [],
  }
}

export default function AlertsPage() {
  const { selectedRegion } = useAppStore()
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS)
  const [severityFilter, setSeverityFilter] = useState<string>('ALL')
  const [showBroadcastModal, setShowBroadcastModal] = useState<boolean>(false)
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [broadcastRegion, setBroadcastRegion] = useState(selectedRegion || 'rudraprayag')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoading(true) })
    alertsApi.all({
      severity: severityFilter !== 'ALL' ? severityFilter : undefined,
      region: selectedRegion,
    })
      .then((res) => {
        if (cancelled) return
        const list = Array.isArray(res.data) ? res.data : (res.data?.alerts ?? res.data?.items ?? [])
        if (Array.isArray(list) && list.length) {
          setAlerts(list.map(mapBackendAlert).sort((x, y) => (SEVERITY_RANK[x.severity] ?? 9) - (SEVERITY_RANK[y.severity] ?? 9)))
        } else {
          setAlerts([])
        }
      })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Alerts API unavailable — showing demo data')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [severityFilter, selectedRegion])

  const filteredAlerts = alerts.filter((a) => {
    if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false
    return true
  })

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault()
    if (!broadcastMessage.trim()) return

    const newAlert: AlertItem = {
      id: `demo_${Date.now()}`,
      hazard: 'MANUAL',
      severity: 'WARNING',
      region: broadcastRegion === 'all' ? 'STATE-WIDE' : broadcastRegion.toUpperCase(),
      regionCode: broadcastRegion,
      probability: 0,
      title: '[LOCAL DEMO] Emergency Broadcast Draft',
      description: broadcastMessage,
      action: 'Follow local civil defense instructions immediately.',
      timeAgo: 'Just now',
      affectedPop: 'All sector residents',
      dispatchedChannels: ['Local demo log only'],
    }

    setAlerts([newAlert, ...alerts])
    setShowBroadcastModal(false)
    setBroadcastMessage('')
    toast('Demo alert logged locally — no live CAP gateway connected')
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Early Warning & Civil Defense Alert Center
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Standardized Common Alerting Protocol (CAP) multi-channel early warning broadcast engine
          </p>
        </div>

        <button
          onClick={() => setShowBroadcastModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white text-xs font-bold tracking-wider uppercase transition-all shadow-lg"
        >
          <Radio size={15} /> Compose Emergency Broadcast
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[rgba(4,13,26,0.8)] border border-[rgba(59,109,196,0.2)] w-fit">
        {['ALL', 'CRITICAL', 'WARNING', 'WATCH', 'ADVISORY'].map((sev) => (
          <button
            key={sev}
            onClick={() => setSeverityFilter(sev)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all ${
              severityFilter === sev
                ? 'bg-[rgba(21,58,128,0.7)] text-[#a8c3f0] border border-[rgba(59,109,196,0.4)] shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {sev}
          </button>
        ))}
      </div>

      {/* Alerts Feed */}
      {loading && (
        <div className="text-xs font-mono text-[#6a96e0] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#6a96e0] animate-pulse" /> Fetching live alerts from backend…
        </div>
      )}
      <div className="space-y-4">
        <AnimatePresence>
          {filteredAlerts.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`glass-card p-5 border-l-4 transition-all ${
                item.severity === 'CRITICAL'
                  ? 'border-l-red-500 hover:border-[rgba(239,68,68,0.5)]'
                  : item.severity === 'WARNING'
                  ? 'border-l-orange-500 hover:border-[rgba(249,115,22,0.5)]'
                  : item.severity === 'WATCH'
                  ? 'border-l-yellow-500 hover:border-[rgba(234,179,8,0.5)]'
                  : 'border-l-blue-500 hover:border-[rgba(59,130,246,0.5)]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded ${
                        item.severity === 'CRITICAL'
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : item.severity === 'WARNING'
                          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                          : item.severity === 'WATCH'
                          ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                      }`}
                    >
                      {item.severity}
                    </span>
                    <span className="text-xs font-semibold text-slate-300">{item.region} Sector</span>
                    <span className="text-xs text-slate-500 font-mono">• {item.timeAgo}</span>
                  </div>

                  <h3 className="text-base font-bold text-white tracking-tight mt-1">{item.title}</h3>
                  <p className="text-xs text-slate-300 mt-1">{item.description}</p>

                  <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)] text-xs text-slate-200 mt-3">
                    <span className="font-bold text-[#a8c3f0] block mb-0.5">Recommended Tactical SOP:</span>
                    {item.action}
                  </div>
                </div>

                <div className="flex flex-col items-end justify-between self-stretch">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Threat Probability</span>
                    <span className="text-2xl font-extrabold text-white font-mono">
                      {(item.probability * 100).toFixed(0)}%
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      <Users size={12} className="inline mr-1" />
                      {item.affectedPop}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end mt-4">
                    {item.dispatchedChannels.map((ch) => (
                      <span
                        key={ch}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono flex items-center gap-1"
                      >
                        <CheckCircle2 size={10} className="text-emerald-400" /> {ch}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Broadcast Modal */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-card p-6 max-w-lg w-full bg-[rgba(4,13,26,0.95)] border border-[rgba(59,109,196,0.4)] shadow-2xl rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[rgba(59,109,196,0.2)] pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Radio className="w-5 h-5 animate-pulse" />
                <h3 className="text-base font-bold text-white">CAP Emergency Warning Dispatcher</h3>
              </div>
              <button
                onClick={() => setShowBroadcastModal(false)}
                className="text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendBroadcast} className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Target Sector:</label>
                <select
                  value={broadcastRegion}
                  onChange={(e) => setBroadcastRegion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-[#6a96e0]"
                >
                  <option value="rudraprayag">Rudraprayag District</option>
                  <option value="kedarnath">Kedarnath Valley & Shrine Corridor</option>
                  <option value="chamoli">Chamoli / Joshimath District</option>
                  <option value="uttarkashi">Uttarkashi / Gangotri Corridor</option>
                  <option value="all">STATE-WIDE (All 13 Districts)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Alert Message (CAP v1.2):</label>
                <textarea
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="e.g. FLASH FLOOD WARNING: Mandakini river rising rapidly. Evacuate riverbank lowlands immediately."
                  rows={4}
                  className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-[#6a96e0]"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-[rgba(239,68,68,0.1)] border border-red-500/30 text-[11px] text-red-300 flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>
                  Dispatches cellular cell-broadcast overrides, audio siren activation, and district magistrate emergency lines.
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Send size={14} /> Transmit CAP Warning
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
