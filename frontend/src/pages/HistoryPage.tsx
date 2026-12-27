import { useState, useEffect } from 'react'
import {
  History, BookOpen
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts'
import { useAppStore } from '../store/store'
import { analyticsApi } from '../services/api'
import toast from 'react-hot-toast'

interface HistoryEvent {
  year: string
  hazard: string
  name: string
  deaths: string
  displaced: string
  severity: string
  description: string
  lessons: string
}

const HISTORICAL_EVENTS = [
  {
    year: 'June 2013',
    hazard: 'CLOUDBURST & FLASH FLOOD',
    name: 'Kedarnath Valley Disaster',
    deaths: '5,748+',
    displaced: '100,000+',
    severity: 'CRITICAL',
    description: 'Catastrophic multi-day cloudburst coupled with Chorabari lake breach triggered massive debris flows down the Mandakini valley.',
    lessons: 'Demonstrated the absolute necessity of automated catchment Doppler radar and coupled debris flow prediction.',
  },
  {
    year: 'Feb 2021',
    hazard: 'GLOF / ROCK-ICE AVALANCHE',
    name: 'Chamoli Flash Flood',
    deaths: '204',
    displaced: '5,000',
    severity: 'CRITICAL',
    description: 'Ronti peak hanging glacier failure caused massive surge down Rishiganga and Dhauliganga rivers, destroying Tapovan Vishnugad project.',
    lessons: 'Highlighted vulnerability of downstream hydropower infrastructure and need for high-altitude thermal satellite surveillance.',
  },
  {
    year: 'Jan 2023',
    hazard: 'LAND SUBSIDENCE',
    name: 'Joshimath Town Subsidence',
    deaths: '0',
    displaced: '800+',
    severity: 'HIGH',
    description: 'Progressive ground subsidence along ancient landslide debris slope causing severe structural fractures across 860+ dwellings.',
    lessons: 'Required continuous InSAR satellite differential interferometry and deep aquifer pore-pressure monitoring.',
  },
  {
    year: 'Aug 2019',
    hazard: 'MONSOON FLOODING',
    name: 'Uttarkashi Cloudbursts',
    deaths: '67',
    displaced: '25,000',
    severity: 'HIGH',
    description: 'Mori block flash floods washed away entire villages along Tons river basin after 280mm downpour in 6 hours.',
    lessons: 'Proved micro-catchment sensor networks must be distributed outside major river valleys into tribal tributaries.',
  },
]

const MONTHLY_RAINFALL = [
  { month: 'Jan', rain: 38 },
  { month: 'Feb', rain: 42 },
  { month: 'Mar', rain: 52 },
  { month: 'Apr', rain: 35 },
  { month: 'May', rain: 48 },
  { month: 'Jun', rain: 168 },
  { month: 'Jul', rain: 385 },
  { month: 'Aug', rain: 412 },
  { month: 'Sep', rain: 285 },
  { month: 'Oct', rain: 62 },
  { month: 'Nov', rain: 28 },
  { month: 'Dec', rain: 22 },
]

function mapEvents(data: any): HistoryEvent[] {
  const list: any[] = Array.isArray(data?.historical_events) ? data.historical_events : []
  return list.map((e: any) => ({
    year: String(e.year ?? '—'),
    hazard: String(e.hazard ?? '—').toUpperCase(),
    name: e.name ?? 'Historical Event',
    deaths: e.deaths != null ? Number(e.deaths).toLocaleString() : '—',
    displaced: e.displaced != null ? Number(e.displaced).toLocaleString() : '—',
    severity: String(e.severity ?? 'MODERATE').toUpperCase(),
    description: e.description ?? '',
    lessons: data?.disaster_frequency?.note
      ? `${data.disaster_frequency.note}${e.source ? ` Source: ${e.source}` : ''}`
      : (e.description ?? ''),
  }))
}

function mapRainfall(data: any): { month: string; rain: number }[] {
  const m = data?.rainfall_monthly_avg_mm
  if (m && typeof m === 'object') {
    return Object.entries(m).map(([month, rain]) => ({ month, rain: Number(rain) || 0 }))
  }
  return MONTHLY_RAINFALL
}

export default function HistoryPage() {
  const { selectedRegion } = useAppStore()
  const [events, setEvents] = useState<HistoryEvent[]>(HISTORICAL_EVENTS)
  const [rainfall, setRainfall] = useState(MONTHLY_RAINFALL)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setLoading(true) })
    analyticsApi.historical(selectedRegion)
      .then((res) => {
        if (cancelled) return
        const mapped = mapEvents(res.data)
        setEvents(mapped.length ? mapped : HISTORICAL_EVENTS)
        setRainfall(mapRainfall(res.data))
      })
      .catch((err: any) => {
        if (cancelled) return
        const detail = err?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Analytics API unavailable — showing archive data')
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
            <History className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Historical Disaster Archive & Climatology
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Chronicle of extreme disaster events, decadal precipitation trends, and training baseline dataset for {selectedRegion.toUpperCase()}
          </p>
        </div>

        <span className="text-xs font-mono text-cyan-300 bg-[rgba(21,58,128,0.3)] px-3 py-1.5 rounded-xl border border-[rgba(59,109,196,0.3)]">
          DATA SOURCE: NDMA, IMD & ISRO ARCHIVES
        </span>
      </div>

      {/* Monthly Climatology Chart */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Uttarakhand 30-Year Monthly Rainfall Climatology (mm)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Highlighting the critical monsoon peak window (July - August)
            </p>
          </div>
          <span className="text-xs font-mono text-amber-300">PEAK RISK: JUL - AUG</span>
        </div>

        <div className="h-64 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rainfall} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="month" stroke="#475569" tick={{ fontSize: 11 }} />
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
              <Bar dataKey="rain" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {loading && (
        <div className="text-xs font-mono text-[#6a96e0] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#6a96e0] animate-pulse" /> Loading historical archive for {selectedRegion.toUpperCase()}…
        </div>
      )}

      {/* Historical Chronology */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
          <BookOpen size={18} className="text-[#6a96e0]" /> Monumental Disaster Case Studies
        </h2>

        <div className="space-y-4">
          {events.map((event) => (
            <div key={event.name} className="glass-card p-5 border-l-4 border-l-red-500 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-red-400 bg-red-500/10 px-2.5 py-1 rounded border border-red-500/20">
                    {event.year}
                  </span>
                  <h3 className="text-base font-bold text-white">{event.name}</h3>
                  <span className="text-xs text-slate-400">({event.hazard})</span>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <span className="text-slate-300">Fatalities: <strong className="text-red-400">{event.deaths}</strong></span>
                  <span className="text-slate-300">Displaced: <strong className="text-amber-300">{event.displaced}</strong></span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{event.description}</p>

              <div className="p-3 rounded-xl bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)] text-xs text-slate-300">
                <span className="font-bold text-[#a8c3f0] block mb-0.5">Integration into PRALAY ML Engine:</span>
                {event.lessons}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
