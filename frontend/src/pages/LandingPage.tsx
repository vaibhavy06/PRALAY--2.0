import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useInView } from 'framer-motion'
import {
  Shield, Menu, X, MapPin, CloudRain, Wind, Droplets, Gauge,
  Thermometer, Eye, AlertTriangle, ArrowRight, Radio, Bot,
  PhoneCall, Newspaper, Siren,
} from 'lucide-react'
import { alertsApi, regionsApi } from '../services/api'
import { timeAgo } from '../utils/helpers'

/* ---------- constants ---------- */
const NAVY = '#102A43'
const GOV = '#174A7E'
const RED = '#D62828'
const CURRENT_YEAR = new Date().getFullYear()
const ORANGE = '#F77F00'

const HERO_SLIDES = [
  'https://images.unsplash.com/photo-1547683905-f686a1685155?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=1920&auto=format&fit=crop',
]

const LOCATIONS = [
  { name: 'Dehradun', lat: 30.3165, lon: 78.0322 },
  { name: 'Rishikesh', lat: 30.0869, lon: 78.2676 },
  { name: 'Haridwar', lat: 29.9457, lon: 78.1642 },
  { name: 'Chamoli', lat: 30.4057, lon: 79.3193 },
  { name: 'Joshimath', lat: 30.5574, lon: 79.5649 },
  { name: 'Uttarkashi', lat: 30.7268, lon: 78.4354 },
  { name: 'Rudraprayag', lat: 30.2858, lon: 78.9806 },
  { name: 'Tehri Garhwal', lat: 30.3764, lon: 78.4812 },
]

const WMO: Record<number, string> = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Light showers', 81: 'Showers', 82: 'Violent showers',
  95: 'Thunderstorm', 96: 'Thunderstorm + hail', 99: 'Thunderstorm + hail',
}

const GALLERY = [
  { title: 'Flood Disasters', desc: 'Riverine and flash flooding across Himalayan valleys.', risk: 'Extreme', img: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?q=80&w=900&auto=format&fit=crop' },
  { title: 'Landslides', desc: 'Slope failures triggered by saturation and seismicity.', risk: 'High', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=900&auto=format&fit=crop' },
  { title: 'Cloudbursts', desc: 'Intense convective bursts over mountain catchments.', risk: 'Extreme', img: 'https://images.unsplash.com/photo-1527482797697-8795b05a13fe?q=80&w=900&auto=format&fit=crop' },
  { title: 'Earthquakes', desc: 'Seismic shaking in the seismically active Himalaya.', risk: 'High', img: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=900&auto=format&fit=crop' },
  { title: 'Forest Fires', desc: 'Dry-season wildfires threatening settlements and forests.', risk: 'High', img: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?q=80&w=900&auto=format&fit=crop' },
  { title: 'Cyclones', desc: 'Cyclonic circulation and remnant moisture ingress.', risk: 'Moderate', img: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?q=80&w=900&auto=format&fit=crop' },
  { title: 'Glacial Lake Outburst', desc: 'GLOF hazards from moraine-dammed lakes at altitude.', risk: 'Extreme', img: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?q=80&w=900&auto=format&fit=crop' },
  { title: 'Rescue & Relief', desc: 'Search, rescue and relief operations in remote terrain.', risk: 'Active', img: 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?q=80&w=900&auto=format&fit=crop' },
]

const sevColor = (s?: string) =>
  s === 'CRITICAL' ? RED : s === 'WARNING' ? ORANGE : s === 'WATCH' ? '#EAB308' : GOV

/* ---------- small components ---------- */
function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Counter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!inView) return
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1400)
      setVal(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [inView, to])
  return <span ref={ref}>{val}{suffix}</span>
}

function SectionHead({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <Reveal className="text-center mb-10">
      <div className="text-[11px] font-bold tracking-[0.25em] uppercase" style={{ color: GOV }}>{kicker}</div>
      <h2 className="text-3xl md:text-4xl font-extrabold mt-2" style={{ color: NAVY, fontFamily: 'Poppins, sans-serif' }}>{title}</h2>
      {sub && <p className="text-sm mt-3 max-w-2xl mx-auto" style={{ color: '#486581' }}>{sub}</p>}
    </Reveal>
  )
}

/* ---------- data hooks ---------- */
function useAlerts() {
  const [alerts, setAlerts] = useState<any[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const load = useCallback(async () => {
    try {
      const res = await alertsApi.all({})
      const d = res.data
      setAlerts(Array.isArray(d) ? d : (d?.alerts ?? []))
      setState('ok')
    } catch { setState('error') }
  }, [])
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void load() })
    const t = setInterval(() => { void load() }, 60000)
    return () => { active = false; clearInterval(t) }
  }, [load])
  return { alerts, state }
}

interface WxDaily { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: number[] }
interface Wx { loc: string; temp: number; code: number; hum: number; wind: number; rain: number; press: number; cloud: number; hi: number; lo: number; daily: WxDaily; updated: string }

function useWeather() {
  const [locIdx, setLocIdx] = useState(0)
  const [wx, setWx] = useState<Wx | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const loc = LOCATIONS[locIdx]
  const load = useCallback(async () => {
    setState('loading')
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
        `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,pressure_msl,cloud_cover` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FKolkata&forecast_days=7`
      const r = await fetch(url)
      if (!r.ok) throw new Error('weather fetch failed')
      const j = await r.json()
      setWx({
        loc: loc.name, temp: j.current.temperature_2m, code: j.current.weather_code,
        hum: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m,
        rain: j.current.precipitation, press: j.current.pressure_msl, cloud: j.current.cloud_cover,
        hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], daily: j.daily, updated: new Date().toLocaleTimeString(),
      })
      setState('ok')
    } catch { setState('error') }
  }, [loc])
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void load() })
    const t = setInterval(() => { void load() }, 600000)
    return () => { active = false; clearInterval(t) }
  }, [load])
  return { wx, state, locIdx, setLocIdx, reload: load }
}

interface NewsItem { title: string; source: string; date: string; link: string }

function useNews() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [cat, setCat] = useState('All')
  const load = useCallback(async () => {
    try {
      const q = 'Uttarakhand flood OR landslide OR cloudburst OR "heavy rainfall"'
      const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`)
      if (!r.ok) throw new Error('rss failed')
      const xml = await r.text()
      const doc = new DOMParser().parseFromString(xml, 'text/xml')
      const nodes = Array.from(doc.querySelectorAll('item')).slice(0, 24)
      setItems(nodes.map((n) => ({
        title: n.querySelector('title')?.textContent ?? '',
        source: n.querySelector('source')?.textContent ?? 'News source',
        date: n.querySelector('pubDate')?.textContent ?? '',
        link: n.querySelector('link')?.textContent ?? '#',
      })))
      setState('ok')
    } catch { setState('error') }
  }, [])
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void load() })
    const t = setInterval(() => { void load() }, 900000)
    return () => { active = false; clearInterval(t) }
  }, [load])
  const filtered = cat === 'All' ? items : items.filter((i) =>
    i.title.toLowerCase().includes(cat.toLowerCase()))
  return { items: filtered, all: items, state, cat, setCat }
}

/* ---------- page ---------- */
export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [slide, setSlide] = useState(0)
  const { alerts, state: alertState } = useAlerts()
  const { wx, state: wxState, locIdx, setLocIdx } = useWeather()
  const { items: news, state: newsState, cat, setCat } = useNews()
  const [regionCount, setRegionCount] = useState(5)

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), 6000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    regionsApi.list().then((r) => {
      const d = r.data
      const n = Array.isArray(d) ? d.length : (d?.regions?.length ?? d?.total ?? 5)
      setRegionCount(n)
    }).catch(() => {})
  }, [])

  const ticker = alerts.slice(0, 8)

  return (
    <div className="min-h-screen bg-[#F3F6F9] text-[#243B53]" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* ===== NAV ===== */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white" style={{ background: NAVY }}>
              <Shield size={22} />
            </div>
            <div>
              <div className="font-extrabold text-lg leading-none tracking-wide" style={{ color: NAVY, fontFamily: 'Poppins' }}>PRALAY</div>
              <div className="text-[9px] uppercase tracking-widest text-slate-500">Predictive Resilience & Adaptive Life-saving AI</div>
            </div>
          </Link>
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-semibold text-[#243B53]">
            {[
              ['Home', '/'], ['Live Monitoring', '/dashboard'], ['Disaster Info', '#gallery'],
              ['Weather', '#weather'], ['News & Alerts', '#news'], ['Digital Twin', '/map'],
              ['Evacuation', '/evacuation'], ['AI Assistant', '#assistant'],
            ].map(([label, href]) => (
              <a key={label} href={href} className="hover:text-[#174A7E] transition-colors">{label}</a>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-3">
            <a href="tel:112" className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-xs font-bold" style={{ background: RED }}>
              <PhoneCall size={13} /> Emergency: 112
            </a>
            <Link to="/login" className="px-4 py-2 rounded-lg text-xs font-bold text-white" style={{ background: GOV }}>Sign In</Link>
            <button onClick={() => setMenuOpen(!menuOpen)} className="lg:hidden text-[#243B53]" aria-label="Menu">
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
          <button onClick={() => setMenuOpen(!menuOpen)} className="lg:hidden text-[#243B53]" aria-label="Menu">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm font-semibold">
            {[['Home', '/'], ['Live Monitoring', '/dashboard'], ['Disaster Info', '#gallery'], ['Weather', '#weather'], ['News & Alerts', '#news'], ['Digital Twin', '/map'], ['Evacuation', '/evacuation'], ['AI Assistant', '#assistant']].map(([l, h]) => (
              <a key={l} href={h} onClick={() => setMenuOpen(false)} className="block py-1.5 text-[#243B53]">{l}</a>
            ))}
            <div className="flex gap-2 pt-2">
              <a href="tel:112" className="flex-1 text-center py-2 rounded-lg text-white text-xs font-bold" style={{ background: RED }}>Emergency: 112</a>
              <Link to="/login" className="flex-1 text-center py-2 rounded-lg text-white text-xs font-bold" style={{ background: GOV }}>Sign In</Link>
            </div>
          </div>
        )}
      </header>

      {/* ===== HERO ===== */}
      <section className="relative h-[88vh] min-h-[560px] flex items-center overflow-hidden">
        <AnimatePresence>
          <motion.img
            key={slide}
            src={HERO_SLIDES[slide]}
            alt="Disaster awareness"
            className="absolute inset-0 w-full h-full object-cover"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 1.4 }}
          />
        </AnimatePresence>
        <div className="absolute inset-0" style={{ background: 'linear-gradient(105deg, rgba(16,42,67,0.92) 0%, rgba(16,42,67,0.72) 45%, rgba(16,42,67,0.35) 100%)' }} />
        <div className="relative max-w-7xl mx-auto px-4 w-full">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold text-sky-200 mb-6 backdrop-blur">
              <Radio size={12} className="animate-pulse" /> Maharana Pratap Engineering College, Kanpur • Academic Decision-Support Prototype
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-[1.08] tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
              INTELLIGENT DISASTER MONITORING &<br />EMERGENCY RESPONSE
            </h1>
            <p className="mt-5 text-base md:text-lg text-slate-200 max-w-2xl leading-relaxed">
              Empowering communities through AI-driven risk assessment, real-time environmental intelligence and smarter emergency preparedness.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/dashboard" className="px-6 py-3 rounded-lg font-bold text-sm text-white shadow-lg flex items-center gap-2" style={{ background: GOV }}>
                Explore Live Monitoring <ArrowRight size={15} />
              </Link>
              <a href="#alerts" className="px-6 py-3 rounded-lg font-bold text-sm text-white border-2 border-white/50 hover:bg-white/10 transition-colors">
                View Disaster Alerts
              </a>
            </div>
            <p className="mt-6 text-[11px] text-slate-300/80 max-w-xl">
              PRALAY is an academic research prototype. It does not replace official warnings from NDMA, SDMA, IMD or local authorities.
            </p>
          </motion.div>
        </div>
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2">
          {HERO_SLIDES.map((_, i) => (
            <button key={i} onClick={() => setSlide(i)} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-8 bg-white' : 'w-3 bg-white/40'}`} aria-label={`Slide ${i + 1}`} />
          ))}
        </div>
      </section>

      {/* ===== STATS ===== */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { v: regionCount, s: '', l: 'Pilot Districts Monitored' },
            { v: 18, s: '+', l: 'Node Evacuation Road Network' },
            { v: 4, s: '', l: 'Multi-Hazard Risk Models' },
            { v: 24, s: '/7', l: 'Decision-Support Monitoring' },
          ].map((st, i) => (
            <Reveal key={i} delay={i * 0.08}>
              <div className="text-4xl font-extrabold" style={{ color: NAVY, fontFamily: 'Poppins' }}>
                <Counter to={st.v} suffix={st.s} />
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wide">{st.l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ===== LIVE ALERTS ===== */}
      <section id="alerts" className="max-w-7xl mx-auto px-4 py-14">
        <SectionHead kicker="Emergency Alerts" title="Live Alert Board" sub="Threshold-driven hazard alerts across pilot districts. DEMO telemetry — synthetic data for demonstration." />
        {alertState === 'loading' && <div className="text-center text-sm text-slate-500 py-8">Loading alerts…</div>}
        {alertState === 'error' && <div className="text-center text-sm text-red-600 py-8">Alert feed unavailable — backend not reachable.</div>}
        {alertState === 'ok' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {ticker.slice(0, 8).map((a: any, i: number) => (
              <Reveal key={a.id ?? i} delay={i * 0.05}>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 h-full">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded text-white" style={{ background: sevColor(a.severity) }}>
                      {(a.severity ?? 'WATCH').toUpperCase()}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{timeAgo(a.created_at)}</span>
                  </div>
                  <div className="text-sm font-bold" style={{ color: NAVY }}>{a.title ?? a.hazard_type}</div>
                  <div className="text-xs text-slate-500 mt-1 line-clamp-2">{a.description ?? a.recommended_action}</div>
                  <div className="text-[10px] text-slate-400 mt-2 font-mono">{a.region_name ?? a.region_code} • {a.hazard_type}</div>
                </div>
              </Reveal>
            ))}
            {ticker.length === 0 && <div className="col-span-full text-center text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-6">No active alerts — all monitored hazards below threshold.</div>}
          </div>
        )}
      </section>

      {/* ===== WEATHER ===== */}
      <section id="weather" className="py-14" style={{ background: NAVY }}>
        <div className="max-w-7xl mx-auto px-4">
          <SectionHead kicker="Live Weather" title="Uttarakhand Weather Monitor" sub="Real-time observations and 7-day forecast via Open-Meteo (free, no key). Auto-refreshes every 10 minutes." />
          <Reveal>
            <div className="flex flex-wrap justify-center gap-2 mb-8">
              {LOCATIONS.map((l, i) => (
                <button key={l.name} onClick={() => setLocIdx(i)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${i === locIdx ? 'text-white shadow' : 'bg-white/10 text-slate-300 hover:bg-white/20'}`}
                  style={i === locIdx ? { background: GOV } : {}}>
                  {l.name}
                </button>
              ))}
            </div>
          </Reveal>
          {wxState === 'loading' && <div className="text-center text-slate-300 text-sm py-10">Fetching live weather…</div>}
          {wxState === 'error' && <div className="text-center text-red-300 text-sm py-10">Weather service unavailable (Open-Meteo unreachable).</div>}
          {wxState === 'ok' && wx && (
            <div className="grid lg:grid-cols-3 gap-6">
              <Reveal className="lg:col-span-1">
                <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-6 h-full">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-5xl font-extrabold text-white" style={{ fontFamily: 'Poppins' }}>{Math.round(wx.temp)}°C</div>
                      <div className="text-sky-200 text-sm font-semibold mt-1">{WMO[wx.code] ?? 'Conditions'}</div>
                      <div className="text-slate-400 text-xs mt-1 flex items-center gap-1"><MapPin size={11} />{wx.loc}, Uttarakhand</div>
                    </div>
                    <CloudRain size={56} className="text-sky-300/60" />
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-6">
                    {[
                      [Thermometer, 'Feels/High-Low', `${Math.round(wx.hi)}° / ${Math.round(wx.lo)}°`],
                      [Droplets, 'Humidity', `${wx.hum}%`],
                      [Wind, 'Wind', `${Math.round(wx.wind)} km/h`],
                      [CloudRain, 'Precipitation', `${wx.rain} mm`],
                      [Gauge, 'Pressure', `${Math.round(wx.press)} hPa`],
                      [Eye, 'Cloud Cover', `${wx.cloud}%`],
                    ].map(([Icon, label, val]: any, i) => (
                      <div key={i} className="bg-white/5 rounded-lg p-3">
                        <Icon size={15} className="text-sky-300 mb-1" />
                        <div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div>
                        <div className="text-sm font-bold text-white">{val}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 text-[10px] text-slate-400">Last updated: {wx.updated} • Source: Open-Meteo • Current = observation, 7-day = model forecast</div>
                </div>
              </Reveal>
              <Reveal delay={0.1} className="lg:col-span-2">
                <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-5 h-full">
                  <div className="text-xs font-bold uppercase tracking-widest text-sky-300 mb-4">7-Day Forecast — {wx.loc}</div>
                  <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
                    {wx.daily.time.map((d: string, i: number) => (
                      <div key={d} className="bg-white/5 rounded-xl p-3 text-center">
                        <div className="text-[10px] font-bold text-slate-300">{new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                        <div className="text-lg my-1">{WMO[wx.daily.weather_code[i]]?.split(' ')[0] ?? '—'}</div>
                        <div className="text-[10px] text-slate-400">{Math.round(wx.daily.precipitation_sum[i] ?? 0)}mm</div>
                        <div className="text-xs font-bold text-white mt-1">{Math.round(wx.daily.temperature_2m_max[i])}° <span className="text-slate-400 font-normal">{Math.round(wx.daily.temperature_2m_min[i])}°</span></div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-[11px] text-amber-300/90 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
                    <AlertTriangle size={13} /> Forecast values are model estimates — always cross-check with IMD official bulletins (mausam.imd.gov.in).
                  </div>
                </div>
              </Reveal>
            </div>
          )}
        </div>
      </section>

      {/* ===== NEWS ===== */}
      <section id="news" className="max-w-7xl mx-auto px-4 py-14">
        <SectionHead kicker="News & Alerts" title="Latest Disaster Headlines" sub="Real media reports via Google News RSS. These are news reports, not official emergency alerts." />
        <Reveal>
          <div className="flex flex-wrap gap-2 mb-6 justify-center">
            {['All', 'Flood', 'Landslide', 'Rainfall', 'Earthquake', 'Uttarakhand'].map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${cat === c ? 'text-white' : 'bg-white border border-slate-300 text-[#243B53] hover:border-[#174A7E]'}`}
                style={cat === c ? { background: GOV } : {}}>{c}</button>
            ))}
          </div>
        </Reveal>
        {newsState === 'loading' && <div className="text-center text-sm text-slate-500 py-8">Loading headlines…</div>}
        {newsState === 'error' && <div className="text-center text-sm text-red-600 py-8">News feed unavailable.</div>}
        {newsState === 'ok' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {news.slice(0, 9).map((n, i) => (
              <Reveal key={i} delay={(i % 3) * 0.06}>
                <a href={n.link} target="_blank" rel="noreferrer" className="block bg-white rounded-xl border border-slate-200 shadow-sm p-4 h-full hover:shadow-md hover:border-[#174A7E]/40 transition-all group">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-[#174A7E] uppercase tracking-wide mb-2">
                    <Newspaper size={12} /> {n.source}
                  </div>
                  <div className="text-sm font-bold leading-snug group-hover:text-[#174A7E] transition-colors line-clamp-3">{n.title}</div>
                  <div className="text-[10px] text-slate-400 mt-3">{n.date}</div>
                </a>
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {/* ===== GALLERY ===== */}
      <section id="gallery" className="py-14 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4">
          <SectionHead kicker="Disaster Awareness" title="Hazard Gallery" sub="Understanding the hazards PRALAY monitors across the Himalayan pilot region." />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {GALLERY.map((g, i) => (
              <Reveal key={g.title} delay={(i % 4) * 0.06}>
                <div className="group relative rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 bg-slate-100 aspect-[4/5]">
                  <img src={g.img} alt={g.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/95 via-[#102A43]/30 to-transparent" />
                  <div className="absolute bottom-0 p-4 w-full">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white" style={{ background: g.risk === 'Extreme' || g.risk === 'Active' ? RED : g.risk === 'High' ? ORANGE : GOV }}>{g.risk} RISK</span>
                    <div className="text-white font-bold text-sm mt-1.5" style={{ fontFamily: 'Poppins' }}>{g.title}</div>
                    <p className="text-[11px] text-slate-300 mt-1 line-clamp-2 opacity-0 group-hover:opacity-100 transition-opacity">{g.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== DIGITAL TWIN + ASSISTANT + EVAC ===== */}
      <section className="max-w-7xl mx-auto px-4 py-14 grid md:grid-cols-3 gap-6">
        {[
          { icon: MapPin, title: 'Interactive Digital Twin', desc: 'GIS map with rivers, roads, villages, shelters, risk heatmaps and evacuation corridors across Uttarakhand.', cta: 'Open Digital Twin', to: '/map', color: GOV },
          { icon: Bot, title: 'PRALAY AI Assistant', desc: 'Grounded chatbot answering from live project telemetry — weather, risk, evacuation routes and preparedness guidance.', cta: 'Open AI Assistant', to: '#assistant', color: RED },
          { icon: Siren, title: 'Evacuation Planner', desc: 'Risk-aware route optimization over the Uttarakhand road network with shelter capacity planning.', cta: 'Plan Evacuation', to: '/evacuation', color: ORANGE },
        ].map((c, i) => (
          <Reveal key={c.title} delay={i * 0.08}>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 h-full flex flex-col hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white mb-4" style={{ background: c.color }}>
                <c.icon size={22} />
              </div>
              <h3 className="font-bold text-lg" style={{ color: NAVY, fontFamily: 'Poppins' }}>{c.title}</h3>
              <p className="text-sm text-slate-600 mt-2 flex-1 leading-relaxed">{c.desc}</p>
              <Link to={c.to} className="mt-5 inline-flex items-center gap-2 text-sm font-bold" style={{ color: c.color }}>
                {c.cta} <ArrowRight size={15} />
              </Link>
            </div>
          </Reveal>
        ))}
      </section>

      {/* ===== EMERGENCY RESOURCES ===== */}
      <section className="py-12" style={{ background: NAVY }}>
        <div className="max-w-7xl mx-auto px-4">
          <Reveal>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center gap-6">
              <div className="w-14 h-14 rounded-full flex items-center justify-center text-white shrink-0 animate-pulse" style={{ background: RED }}>
                <PhoneCall size={26} />
              </div>
              <div className="flex-1 text-center md:text-left">
                <div className="text-white font-extrabold text-lg" style={{ fontFamily: 'Poppins' }}>In an emergency, call official helplines — not this website.</div>
                <div className="text-slate-300 text-sm mt-1">National Emergency <strong className="text-white">112</strong> • Ambulance <strong className="text-white">108</strong> • Women Helpline <strong className="text-white">181</strong> • NDMA: ndma.gov.in • IMD: mausam.imd.gov.in</div>
              </div>
              <a href="tel:112" className="px-6 py-3 rounded-lg bg-white font-extrabold text-sm" style={{ color: RED }}>Call 112 Now</a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-[#0b1a2e] text-slate-400">
        <div className="max-w-7xl mx-auto px-4 py-12 grid md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white" style={{ background: GOV }}><Shield size={22} /></div>
              <div>
                <div className="font-extrabold text-white text-lg" style={{ fontFamily: 'Poppins' }}>PRALAY</div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500">Predictive Resilience & Adaptive Life-saving AI</div>
              </div>
            </div>
            <p className="text-xs leading-relaxed max-w-md">
              An AI-assisted disaster-management decision-support prototype developed at Maharana Pratap Engineering College, Kanpur for the Smart India Hackathon. All environmental data shown is synthetic demo telemetry.
            </p>
          </div>
          <div>
            <div className="text-white font-bold text-sm mb-3">Platform</div>
            <div className="space-y-2 text-xs">
              {[['Command Center', '/dashboard'], ['Digital Twin Map', '/map'], ['Risk Assessment', '/risk'], ['Evacuation Planner', '/evacuation'], ['AI Assistant', '#assistant']].map(([l, h]) => (
                <a key={l} href={h} className="block hover:text-white transition-colors">{l}</a>
              ))}
            </div>
          </div>
          <div>
            <div className="text-white font-bold text-sm mb-3">Official Resources</div>
            <div className="space-y-2 text-xs">
              {[['NDMA', 'https://ndma.gov.in'], ['IMD', 'https://mausam.imd.gov.in'], ['NCS', 'https://seismo.gov.in'], ['CWC', 'https://cwc.gov.in']].map(([l, h]) => (
                <a key={l} href={h} target="_blank" rel="noreferrer" className="block hover:text-white transition-colors">{l}</a>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px]">
          © {CURRENT_YEAR} PRALAY — Academic prototype. Not an official emergency alert system. Does not replace NDMA/SDMA/IMD/CWC warnings.
        </div>
      </footer>
    </div>
  )
}
