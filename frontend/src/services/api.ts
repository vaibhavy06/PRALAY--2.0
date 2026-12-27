import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Attach JWT token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pralay_access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 by attempting a single token refresh when a refresh token is stored
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config
    const status = error?.response?.status
    const url = String(originalRequest?.url ?? '')
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh')

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem('pralay_refresh_token')
      if (refreshToken) {
        originalRequest._retry = true
        try {
          const refreshRes = await axios.post(`${api.defaults.baseURL}/auth/refresh`, { refresh_token: refreshToken })
          const { access_token, refresh_token } = refreshRes.data
          localStorage.setItem('pralay_access_token', access_token)
          localStorage.setItem('pralay_refresh_token', refresh_token)
          originalRequest.headers = originalRequest.headers ?? {}
          originalRequest.headers.Authorization = `Bearer ${access_token}`
          return api(originalRequest)
        } catch {
          localStorage.removeItem('pralay_access_token')
          localStorage.removeItem('pralay_refresh_token')
        }
      }
    }
    return Promise.reject(error)
  }
)

// ── Auth ──────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: { email: string; username: string; password: string; full_name?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  refresh: (refresh_token: string) => api.post('/auth/refresh', { refresh_token }),
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export const dashboardApi = {
  get: () => api.get('/dashboard'),
}

// ── Regions ───────────────────────────────────────────────────────────────────

export const regionsApi = {
  list: () => api.get('/regions'),
  get: (code: string) => api.get(`/regions/${code}`),
}

// ── Weather ───────────────────────────────────────────────────────────────────

export const weatherApi = {
  all: () => api.get('/weather'),
  get: (code: string) => api.get(`/weather/${code}`),
  current: () => api.get('/weather/current'),
}

// ── Rivers ────────────────────────────────────────────────────────────────────

export const riversApi = {
  all: () => api.get('/rivers'),
  get: (code: string) => api.get(`/rivers/${code}`),
}

// ── Hazards ───────────────────────────────────────────────────────────────────

export const hazardsApi = {
  flood: () => api.get('/hazards/flood'),
  floodRegion: (code: string) => api.get(`/hazards/flood/${code}`),
  landslide: () => api.get('/hazards/landslide'),
  landslideRegion: (code: string) => api.get(`/hazards/landslide/${code}`),
}

// ── Risk ──────────────────────────────────────────────────────────────────────

export const riskApi = {
  all: () => api.get('/risk'),
  get: (code: string) => api.get(`/risk/${code}`),
  villages: () => api.get('/risk/villages'),
}

// ── Alerts ────────────────────────────────────────────────────────────────────

export const alertsApi = {
  all: (params?: { severity?: string; region?: string }) =>
    api.get('/alerts', { params }),
}

// ── Maps ──────────────────────────────────────────────────────────────────────

export const mapsApi = {
  riskGeoJSON: () => api.get('/maps/risk'),
}

// ── Assistant ─────────────────────────────────────────────────────────────────

export const assistantApi = {
  query: (data: { query: string; region_code?: string }) =>
    api.post('/assistant/query', data),
}

// ── Providers ─────────────────────────────────────────────────────────────────

export const providersApi = {
  status: () => api.get('/providers/status'),
}

// ── Simulation ────────────────────────────────────────────────────────────────

export const simulationsApi = {
  run: (params: {
    region_code: string
    rainfall_multiplier?: number
    river_level_delta?: number
    soil_moisture_delta?: number
  }) => api.post('/simulations/run', null, { params }),
  counterfactuals: (region_code: string) =>
    api.get('/simulations/counterfactuals', { params: { region_code } }),
  cascade: (region_code: string) =>
    api.get('/simulations/cascade', { params: { region_code } }),
}

// ── Simulation (legacy alias kept for compatibility) ─────────────────────────

export const simulationApi = simulationsApi

// ── Cascade ───────────────────────────────────────────────────────────────────

export const cascadeApi = {
  get: (code: string) => api.get(`/cascade/${code}`),
}

// ── Evacuation ────────────────────────────────────────────────────────────────

export const evacuationApi = {
  routes: (code: string) => api.get(`/evacuation/${code}`),
  plan: (params: { origin: string; destination?: string; hazard_penalty?: number; avoid_blocked?: boolean }) =>
    api.get('/evacuation/plan', { params }),
}

// ── Infrastructure ────────────────────────────────────────────────────────────

export const infraApi = {
  get: (code: string) => api.get(`/infrastructure/${code}`),
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export const analyticsApi = {
  historical: (code: string) => api.get(`/analytics/historical/${code}`),
  overview: () => api.get('/analytics'),
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export const adminApi = {
  users: () => api.get('/admin/users'),
  updateRole: (userId: string, role: string) => api.put(`/admin/users/${userId}/role`, null, { params: { role } }),
  toggleStatus: (userId: string, isActive: boolean) => api.put(`/admin/users/${userId}/status`, null, { params: { is_active: isActive } }),
  system: () => api.get('/admin/system'),
  thresholds: () => api.get('/admin/thresholds'),
  updateThresholds: (updates: Record<string, number>) =>
    api.put('/admin/thresholds', updates),
}

// ── Health ────────────────────────────────────────────────────────────────────

export const healthApi = {
  check: () => api.get('/health'),
  db: () => api.get('/health/db'),
  providers: () => api.get('/health/providers'),
}

export default api
