import { useState } from 'react'
import {
  Settings, Key, Bell, Save
} from 'lucide-react'
import { useAuthStore, useAppStore } from '../store/store'
import toast from 'react-hot-toast'

const SETTINGS_KEY = 'pralay_settings'

function loadAllSettings() {
  const defaults = {
    cellBroadcastEnabled: true,
    audioSirenEnabled: true,
    autoSdrfAlert: true,
    openWeatherKey: '',
    geminiKey: '',
    mapApiKey: '',
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) return { ...defaults, ...JSON.parse(raw) }
  } catch { /* ignore */ }
  return defaults
}

export default function SettingsPage() {
  const { user } = useAuthStore()
  const { demoMode, setDemoMode } = useAppStore()
  const [initialPrefs] = useState(loadAllSettings)

  // API settings state — demo keys are NOT transmitted anywhere; stored locally only
  const [openWeatherKey, setOpenWeatherKey] = useState<string>(initialPrefs.openWeatherKey)
  const [geminiKey, setGeminiKey] = useState<string>(initialPrefs.geminiKey)
  const [mapApiKey, setMapApiKey] = useState<string>(initialPrefs.mapApiKey)

  // Toggles (persisted to localStorage)
  const [cellBroadcastEnabled, setCellBroadcastEnabled] = useState<boolean>(initialPrefs.cellBroadcastEnabled)
  const [audioSirenEnabled, setAudioSirenEnabled] = useState<boolean>(initialPrefs.audioSirenEnabled)
  const [autoSdrfAlert, setAutoSdrfAlert] = useState<boolean>(initialPrefs.autoSdrfAlert)

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault()
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        cellBroadcastEnabled,
        audioSirenEnabled,
        autoSdrfAlert,
        openWeatherKey,
        geminiKey,
        mapApiKey,
      }))
      toast.success('Preferences saved to local storage (demo)')
    } catch {
      toast.error('Failed to save preferences')
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-[1200px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Platform & Integration Preferences
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Configure external telemetry keys, automated alerting protocols, and user display settings
          </p>
        </div>

        <button
          onClick={handleSaveSettings}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md"
        >
          <Save size={14} /> Save Preferences
        </button>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* User Identity Banner */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[rgba(21,58,128,0.5)] border border-[rgba(59,109,196,0.4)] flex items-center justify-center text-lg font-bold text-[#6a96e0]">
              {user?.username?.[0]?.toUpperCase() ?? 'O'}
            </div>
            <div>
              <div className="text-sm font-bold text-white">{user?.username ?? 'Civil Defense Officer'}</div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">{user?.email ?? 'commander@pralay.org'}</div>
              <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                ROLE: {user?.role ?? 'COMMANDER'}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-slate-500 font-mono block">STATION</span>
            <span className="text-xs font-semibold text-slate-300">Uttarakhand Disaster Command Center</span>
          </div>
        </div>

        {/* Dispatch Notification Channels */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[rgba(59,109,196,0.2)] pb-3">
            <Bell size={18} className="text-[#6a96e0]" />
            <h2 className="text-base font-bold text-white tracking-tight">Automated CAP Emergency Channels</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="flex items-start justify-between p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] cursor-pointer">
              <div>
                <span className="font-bold text-white block">Cellular SMS Cell-Broadcast</span>
                <span className="text-slate-400 mt-1 block">Geo-fenced push notifications to all phones in sector</span>
              </div>
              <input
                type="checkbox"
                checked={cellBroadcastEnabled}
                onChange={(e) => setCellBroadcastEnabled(e.target.checked)}
                className="mt-1 rounded accent-blue-500 w-4 h-4"
              />
            </label>

            <label className="flex items-start justify-between p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] cursor-pointer">
              <div>
                <span className="font-bold text-white block">Acoustic Siren System Integration</span>
                <span className="text-slate-400 mt-1 block">Automated relay to town warning sirens</span>
              </div>
              <input
                type="checkbox"
                checked={audioSirenEnabled}
                onChange={(e) => setAudioSirenEnabled(e.target.checked)}
                className="mt-1 rounded accent-blue-500 w-4 h-4"
              />
            </label>

            <label className="flex items-start justify-between p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] cursor-pointer">
              <div>
                <span className="font-bold text-white block">Automated SDRF Hotline Dispatch</span>
                <span className="text-slate-400 mt-1 block">Immediate alerting of State Disaster Response Force</span>
              </div>
              <input
                type="checkbox"
                checked={autoSdrfAlert}
                onChange={(e) => setAutoSdrfAlert(e.target.checked)}
                className="mt-1 rounded accent-blue-500 w-4 h-4"
              />
            </label>

            <label className="flex items-start justify-between p-3.5 rounded-xl bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.2)] cursor-pointer">
              <div>
                <span className="font-bold text-white block">Demo Simulation Mode</span>
                <span className="text-slate-400 mt-1 block">Use realistic synthetic seed data for drill training</span>
              </div>
              <input
                type="checkbox"
                checked={demoMode}
                onChange={(e) => setDemoMode(e.target.checked)}
                className="mt-1 rounded accent-amber-500 w-4 h-4"
              />
            </label>
          </div>
        </div>

        {/* API Credentials */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[rgba(59,109,196,0.2)] pb-3">
            <Key size={18} className="text-[#6a96e0]" />
            <h2 className="text-base font-bold text-white tracking-tight">External Telemetry API Credentials</h2>
          </div>

          <p className="text-[11px] text-amber-300/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            Demo only — these keys are stored in your browser's local storage and are NOT transmitted to any backend or third-party service.
          </p>

          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 font-semibold block mb-1">OpenWeatherMap API Key:</label>
              <input
                type="password"
                placeholder="owm_live_sk_..."
                value={openWeatherKey}
                onChange={(e) => setOpenWeatherKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-[#6a96e0]"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Used for live 1-hour Doppler precipitation radar integration</span>
            </div>

            <div>
              <label className="text-slate-300 font-semibold block mb-1">Google Gemini API Key (PRALAY AI Assistant):</label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-[#6a96e0]"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Powers natural language emergency sitrep summarization</span>
            </div>

            <div>
              <label className="text-slate-300 font-semibold block mb-1">MapTiler / Mapbox Key:</label>
              <input
                type="password"
                placeholder="pk.eyJ1I..."
                value={mapApiKey}
                onChange={(e) => setMapApiKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-[#6a96e0]"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Vector contour elevation tiles and high-res satellite orthomosaics</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
