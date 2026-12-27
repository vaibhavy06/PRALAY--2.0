import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
  id: string
  email: string
  username: string
  full_name?: string
  role: string
  is_active: boolean
}

interface AuthStore {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  setAuth: (user: User, accessToken: string, refreshToken: string) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  enterDemoMode: () => void
  clearAuth: () => void
  updateUser: (user: User) => void
}

const DEMO_USER: User = {
  id: 'demo',
  email: 'demo.officer@pralay.gov.in',
  username: 'demo_officer',
  role: 'ADMIN',
  is_active: true,
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      setAuth: (user, accessToken, refreshToken) => {
        localStorage.setItem('pralay_access_token', accessToken)
        localStorage.setItem('pralay_refresh_token', refreshToken)
        set({ user, accessToken, refreshToken, isAuthenticated: true })
      },
      setTokens: (accessToken, refreshToken) => {
        localStorage.setItem('pralay_access_token', accessToken)
        localStorage.setItem('pralay_refresh_token', refreshToken)
        set({ accessToken, refreshToken, isAuthenticated: true })
      },
      enterDemoMode: () => {
        // No fake JWTs — backend DEMO_MODE accepts missing tokens.
        localStorage.removeItem('pralay_access_token')
        localStorage.removeItem('pralay_refresh_token')
        set({ user: DEMO_USER, accessToken: null, refreshToken: null, isAuthenticated: true })
      },
      clearAuth: () => {
        localStorage.removeItem('pralay_access_token')
        localStorage.removeItem('pralay_refresh_token')
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false })
      },
      updateUser: (user) => set({ user }),
    }),
    {
      name: 'pralay-auth',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

// App settings store
interface AppStore {
  demoMode: boolean
  selectedRegion: string
  sidebarOpen: boolean
  setDemoMode: (v: boolean) => void
  setSelectedRegion: (code: string) => void
  toggleSidebar: () => void
}

export const useAppStore = create<AppStore>((set) => ({
  demoMode: true,
  selectedRegion: 'rudraprayag',
  sidebarOpen: true,
  setDemoMode: (v) => set({ demoMode: v }),
  setSelectedRegion: (code) => set({ selectedRegion: code }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}))
