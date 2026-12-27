import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore, useAppStore } from '../store/store'
import { authApi } from '../services/api'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Map, ShieldAlert, Bell, TrendingUp,
  FlaskConical, GitBranch, Route, Building2, History,
  Settings, Shield, Activity, LogOut, ChevronLeft, Menu,
  AlertTriangle, Zap
} from 'lucide-react'
import { cn } from '../utils/helpers'
import toast from 'react-hot-toast'

const navItems = [
  { path: '/dashboard', label: 'Command Center', icon: LayoutDashboard, group: 'main' },
  { path: '/map', label: 'Live Risk Map', icon: Map, group: 'main' },
  { path: '/risk', label: 'Risk Assessment', icon: ShieldAlert, group: 'main' },
  { path: '/alerts', label: 'Alerts', icon: Bell, group: 'main' },
  { path: '/forecast', label: 'Forecast', icon: TrendingUp, group: 'analysis' },
  { path: '/simulation', label: 'What-If Simulator', icon: FlaskConical, group: 'analysis' },
  { path: '/cascade', label: 'Cascade Model', icon: GitBranch, group: 'analysis' },
  { path: '/evacuation', label: 'Evacuation Planner', icon: Route, group: 'analysis' },
  { path: '/infrastructure', label: 'Infrastructure', icon: Building2, group: 'analysis' },
  { path: '/history', label: 'Historical Data', icon: History, group: 'analysis' },
  { path: '/admin', label: 'Admin Dashboard', icon: Shield, group: 'system' },
  { path: '/health', label: 'System Health', icon: Activity, group: 'system' },
  { path: '/settings', label: 'Settings', icon: Settings, group: 'system' },
]

const groupLabels: Record<string, string> = {
  main: 'Intelligence',
  analysis: 'Analysis',
  system: 'System',
}

export default function AppLayout() {
  const { user, clearAuth } = useAuthStore()
  const { sidebarOpen, toggleSidebar, selectedRegion } = useAppStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch { /* ignore */ }
    clearAuth()
    toast.success('Signed out')
    navigate('/')
  }

  const groups = ['main', 'analysis', 'system']

  return (
    <div className="flex h-screen bg-[#020409] overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col h-full border-r border-[rgba(59,109,196,0.15)] bg-[rgba(4,13,26,0.95)] overflow-hidden shrink-0"
          >
            {/* Logo */}
            <div className="flex items-center gap-3 px-5 py-5 border-b border-[rgba(59,109,196,0.15)]">
              <div className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-[rgba(21,58,128,0.4)] border border-[rgba(59,109,196,0.4)]">
                <Zap size={18} className="text-[#6a96e0]" />
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#22c55e] animate-pulse" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#a8c3f0] tracking-widest font-['Outfit']">PRALAY</div>
                <div className="text-[10px] text-[#3b6dc4] tracking-wider">DISASTER INTELLIGENCE</div>
              </div>
            </div>

            {/* Demo Mode Banner */}
            <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-[rgba(234,179,8,0.08)] border border-[rgba(234,179,8,0.2)]">
              <div className="flex items-center gap-2">
                <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                <span className="text-[10px] text-amber-300 font-semibold tracking-wider">DEMO MODE ACTIVE</span>
              </div>
              <p className="text-[9px] text-amber-400/60 mt-1">Synthetic data for demonstration</p>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
              {groups.map((group) => {
                const items = navItems.filter((n) => n.group === group)
                return (
                  <div key={group}>
                    <div className="px-2 mb-2 text-[10px] font-semibold tracking-widest text-[#3b6dc4] uppercase">
                      {groupLabels[group]}
                    </div>
                    <div className="space-y-0.5">
                      {items.map(({ path, label, icon: Icon }) => (
                        <NavLink key={path} to={path}
                          className={({ isActive }) => cn(
                            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                            isActive
                              ? 'bg-[rgba(21,58,128,0.5)] text-[#a8c3f0] border border-[rgba(59,109,196,0.3)]'
                              : 'text-[#4a6080] hover:text-[#6a96e0] hover:bg-[rgba(21,58,128,0.25)]'
                          )}
                        >
                          <Icon size={15} />
                          <span>{label}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                )
              })}
            </nav>

            {/* User */}
            <div className="px-4 py-4 border-t border-[rgba(59,109,196,0.15)]">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[rgba(21,58,128,0.5)] text-[#6a96e0] text-xs font-bold">
                  {user?.username?.[0]?.toUpperCase() ?? 'D'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-[#a8c3f0] truncate">{user?.username ?? 'Demo Officer'}</div>
                  <div className="text-[10px] text-[#3b6dc4]">{user?.role ?? 'DEMO'}</div>
                </div>
              </div>
              {user ? (
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs text-[#4a6080] hover:text-[#ef4444] hover:bg-[rgba(239,68,68,0.08)] transition-colors"
                >
                  <LogOut size={13} />
                  Sign out
                </button>
              ) : (
                <button
                  onClick={() => navigate('/login')}
                  className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs text-[#6a96e0] hover:text-[#a8c3f0] hover:bg-[rgba(21,58,128,0.25)] transition-colors"
                >
                  Sign in
                </button>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center gap-4 px-5 py-3 border-b border-[rgba(59,109,196,0.15)] bg-[rgba(4,13,26,0.8)] backdrop-blur-sm shrink-0">
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg text-[#3b6dc4] hover:text-[#6a96e0] hover:bg-[rgba(21,58,128,0.3)] transition-colors"
          >
            {sidebarOpen ? <ChevronLeft size={18} /> : <Menu size={18} />}
          </button>

          <div className="flex-1" />

          {/* Region selector */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[rgba(21,58,128,0.2)] border border-[rgba(59,109,196,0.2)]">
            <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
            <span className="text-xs text-[#6a96e0] font-medium capitalize">{selectedRegion.replace('_', ' ')}</span>
          </div>

          {/* Demo badge */}
          <span className="badge-demo text-[10px]">◎ DEMO DATA</span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
