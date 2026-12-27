import { useState, useEffect, useCallback } from 'react'
import {
  Shield, Users, Sliders, Save, AlertTriangle, Loader2
} from 'lucide-react'
import { adminApi } from '../services/api'
import { useAuthStore } from '../store/store'
import { timeAgo } from '../utils/helpers'
import toast from 'react-hot-toast'

interface AdminUser {
  id: string
  name: string
  email: string
  username: string
  role: string
  status: 'ACTIVE' | 'SUSPENDED'
  lastLogin: string
  createdAt: string
}

const FALLBACK_ROLES = ['PUBLIC', 'USER', 'ANALYST', 'AUTHORITY', 'ADMIN']

// Candidate backend key names for the three calibration sliders
const THRESHOLD_KEYS = {
  rain: ['rainfall_24h_mm', 'rainfall_threshold_mm', 'rainfall_cutoff_mm', 'rainfall_24h_threshold'],
  river: ['river_margin_m', 'river_danger_margin_m', 'river_buffer_m', 'river_level_margin_m'],
  soil: ['soil_saturation_pct', 'soil_saturation_threshold_pct', 'soil_liquefaction_pct', 'soil_threshold_pct'],
} as const

function is403(err: any): boolean {
  return err?.response?.status === 403
}

function errMsg(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  return fallback
}

export default function AdminPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'ADMIN'

  const [users, setUsers] = useState<AdminUser[]>([])
  const [systemInfo, setSystemInfo] = useState<Record<string, any> | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Resolved slider state: {key, value}
  const [sliders, setSliders] = useState<Record<'rain' | 'river' | 'soil', { key: string; value: number }>>({
    rain: { key: THRESHOLD_KEYS.rain[0], value: 100 },
    river: { key: THRESHOLD_KEYS.river[0], value: 1.5 },
    soil: { key: THRESHOLD_KEYS.soil[0], value: 85 },
  })

  const loadAll = useCallback(async () => {
    setLoading(true)
    setForbidden(false)
    const [uRes, sRes, tRes] = await Promise.allSettled([
      adminApi.users(),
      adminApi.system(),
      adminApi.thresholds(),
    ])

    if (uRes.status === 'fulfilled') {
      const d = uRes.value.data
      const list: any[] = Array.isArray(d) ? d : (d?.users ?? [])
      setUsers(list.map((u: any) => ({
        id: String(u.id ?? u.user_id ?? ''),
        name: u.full_name ?? u.name ?? u.username ?? '—',
        email: u.email ?? '—',
        username: u.username ?? '—',
        role: String(u.role ?? 'USER').toUpperCase(),
        status: u.is_active === false ? 'SUSPENDED' : 'ACTIVE',
        lastLogin: u.last_login ? timeAgo(u.last_login) : '—',
        createdAt: u.created_at ? timeAgo(u.created_at) : '—',
      })))
    } else if (is403(uRes.reason)) {
      setForbidden(true)
      toast.error('Admin role required (backend UserRole.ADMIN)')
    } else {
      toast.error(errMsg(uRes.reason, 'Failed to load users'))
    }

    if (sRes.status === 'fulfilled') {
      const d = sRes.value.data
      setSystemInfo(d && typeof d === 'object' ? d : { value: d })
    } else if (is403(sRes.reason)) {
      setForbidden(true)
    }

    if (tRes.status === 'fulfilled') {
      const d = tRes.value.data
      const t: Record<string, number> = {}
      const src = d?.thresholds && typeof d.thresholds === 'object' ? d.thresholds : (d && typeof d === 'object' ? d : {})
      Object.entries(src).forEach(([k, v]) => {
        const n = Number(v)
        if (Number.isFinite(n)) t[k] = n
      })
      void t // slider resolution happens inline below
      const pick = (candidates: readonly string[], fallback: number) => {
        const hit = candidates.find((c) => t[c] != null)
        return { key: hit ?? candidates[0], value: hit ? t[hit] : fallback }
      }
      setSliders({
        rain: pick(THRESHOLD_KEYS.rain, 100),
        river: pick(THRESHOLD_KEYS.river, 1.5),
        soil: pick(THRESHOLD_KEYS.soil, 85),
      })
    } else if (is403(tRes.reason)) {
      setForbidden(true)
    } else {
      toast.error(errMsg(tRes.reason, 'Failed to load thresholds'))
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) void loadAll() })
    return () => { active = false }
  }, [loadAll])

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await adminApi.updateRole(userId, newRole)
      toast.success('User clearance role updated')
      loadAll()
    } catch (err: any) {
      if (is403(err)) {
        setForbidden(true)
        toast.error('Admin role required (backend UserRole.ADMIN)')
      } else {
        toast.error(errMsg(err, 'Failed to update role'))
      }
    }
  }

  const handleToggleStatus = async (u: AdminUser) => {
    try {
      await adminApi.toggleStatus(u.id, u.status !== 'ACTIVE')
      toast.success('User status toggled')
      loadAll()
    } catch (err: any) {
      if (is403(err)) {
        setForbidden(true)
        toast.error('Admin role required (backend UserRole.ADMIN)')
      } else {
        toast.error(errMsg(err, 'Failed to toggle status'))
      }
    }
  }

  const handleSaveThresholds = async () => {
    setSaving(true)
    try {
      await adminApi.updateThresholds({
        [sliders.rain.key]: sliders.rain.value,
        [sliders.river.key]: sliders.river.value,
        [sliders.soil.key]: sliders.soil.value,
      })
      toast.success('Thresholds saved to backend rule engine')
      loadAll()
    } catch (err: any) {
      if (is403(err)) {
        setForbidden(true)
        toast.error('Admin role required (backend UserRole.ADMIN)')
      } else {
        toast.error(errMsg(err, 'Failed to save thresholds'))
      }
    } finally {
      setSaving(false)
    }
  }

  const slidersDisabled = !isAdmin || forbidden

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#6a96e0]" />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Mission Control Security & Administration
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Access control clearances, role delegation, and sensor threshold calibration
            {!isAdmin && ' • signed in as ' + (user?.role ?? 'anonymous') + ' (mutations require ADMIN)'}
          </p>
        </div>

        <button
          onClick={handleSaveThresholds}
          disabled={saving || slidersDisabled}
          title={slidersDisabled ? 'Admin role required (backend UserRole.ADMIN)' : undefined}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Commit System Configuration
        </button>
      </div>

      {forbidden && (
        <div className="glass-card p-4 border-l-4 border-l-red-500 flex items-start gap-3">
          <AlertTriangle size={18} className="text-red-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-red-300">Admin role required (backend UserRole.ADMIN)</div>
            <p className="text-xs text-slate-400 mt-1">
              The backend rejected admin endpoints with HTTP 403. Sign in with an account whose role is ADMIN, or use demo mode for read-only exploration.
            </p>
          </div>
        </div>
      )}

      {loading && (
        <div className="text-xs font-mono text-[#6a96e0] flex items-center gap-2">
          <Loader2 size={12} className="animate-spin" /> Loading admin data…
        </div>
      )}

      {/* System Info */}
      {systemInfo && (
        <div className="glass-card p-5 space-y-3">
          <h2 className="text-base font-bold text-white tracking-tight">Backend System Information</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
            {Object.entries(systemInfo).slice(0, 12).map(([k, v]) => (
              <div key={k} className="p-2.5 rounded-lg bg-[rgba(4,13,26,0.6)] border border-[rgba(59,109,196,0.15)]">
                <span className="text-slate-400 block text-[10px] uppercase">{k.replace(/_/g, ' ')}</span>
                <span className="text-white font-bold break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Threshold Calibration Row */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[rgba(59,109,196,0.2)] pb-3">
          <div className="flex items-center gap-2">
            <Sliders size={18} className="text-[#6a96e0]" />
            <h2 className="text-base font-bold text-white tracking-tight">Automated Trigger Threshold Calibration</h2>
          </div>
          <span className="text-[10px] font-mono text-cyan-300">RULE ENGINE</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {/* Threshold 1 */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Extreme Rainfall Warning Cutoff</span>
              <span className="text-cyan-300 font-bold font-mono">{sliders.rain.value} mm / 24h</span>
            </div>
            <input
              type="range"
              min="60"
              max="160"
              step="5"
              value={sliders.rain.value}
              disabled={slidersDisabled}
              onChange={(e) => setSliders((s) => ({ ...s, rain: { ...s.rain, value: parseInt(e.target.value) } }))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400 disabled:opacity-50"
            />
            <span className="text-[10px] text-slate-500 font-mono block">
              Key: {sliders.rain.key}{slidersDisabled ? ' • requires ADMIN' : ''}
            </span>
          </div>

          {/* Threshold 2 */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">River Danger Level Margin</span>
              <span className="text-indigo-300 font-bold font-mono">+{sliders.river.value.toFixed(1)} m buffer</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={sliders.river.value}
              disabled={slidersDisabled}
              onChange={(e) => setSliders((s) => ({ ...s, river: { ...s.river, value: parseFloat(e.target.value) } }))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-400 disabled:opacity-50"
            />
            <span className="text-[10px] text-slate-500 font-mono block">
              Key: {sliders.river.key}{slidersDisabled ? ' • requires ADMIN' : ''}
            </span>
          </div>

          {/* Threshold 3 */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Soil Saturation Liquefaction Index</span>
              <span className="text-amber-300 font-bold font-mono">{sliders.soil.value}% Saturation</span>
            </div>
            <input
              type="range"
              min="65"
              max="95"
              step="1"
              value={sliders.soil.value}
              disabled={slidersDisabled}
              onChange={(e) => setSliders((s) => ({ ...s, soil: { ...s.soil, value: parseInt(e.target.value) } }))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 disabled:opacity-50"
            />
            <span className="text-[10px] text-slate-500 font-mono block">
              Key: {sliders.soil.key}{slidersDisabled ? ' • requires ADMIN' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Users Access Management */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#6a96e0]" />
            <h2 className="text-base font-bold text-white tracking-tight">Active User Clearances & Credentials</h2>
          </div>
          <span className="text-[10px] font-mono text-slate-400">{users.length} USERS</span>
        </div>

        {users.length === 0 && !loading ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            {forbidden ? 'User list unavailable — admin role required.' : 'No users returned by backend.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[rgba(59,109,196,0.2)] text-slate-400 uppercase font-mono">
                  <th className="pb-3 font-semibold">Officer / Agency</th>
                  <th className="pb-3 font-semibold">Email</th>
                  <th className="pb-3 font-semibold">Clearance Role</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Last Active</th>
                  <th className="pb-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(59,109,196,0.1)]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[rgba(21,58,128,0.15)] transition-colors">
                    <td className="py-3">
                      <div className="font-bold text-white">{u.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">@{u.username} • joined {u.createdAt}</div>
                    </td>
                    <td className="py-3 text-slate-300 font-mono">{u.email}</td>
                    <td className="py-3">
                      <select
                        value={u.role}
                        disabled={forbidden || !isAdmin}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-xs focus:outline-none disabled:opacity-50"
                      >
                        {FALLBACK_ROLES.includes(u.role) ? null : <option value={u.role}>{u.role}</option>}
                        {FALLBACK_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                        u.status === 'ACTIVE'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-red-500/20 text-red-300 border border-red-500/30'
                      }`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400 font-mono">{u.lastLogin}</td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => handleToggleStatus(u)}
                        disabled={forbidden || !isAdmin}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] disabled:opacity-50"
                      >
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Reinstate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
