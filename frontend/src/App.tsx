import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import type { ReactElement } from 'react'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import AppLayout from './layouts/AppLayout'
import DashboardPage from './pages/DashboardPage'
import MapPage from './pages/MapPage'
import RiskPage from './pages/RiskPage'
import AlertsPage from './pages/AlertsPage'
import ForecastPage from './pages/ForecastPage'
import SimulationPage from './pages/SimulationPage'
import CascadePage from './pages/CascadePage'
import EvacuationPage from './pages/EvacuationPage'
import HistoryPage from './pages/HistoryPage'
import InfrastructurePage from './pages/InfrastructurePage'
import AdminPage from './pages/AdminPage'
import SettingsPage from './pages/SettingsPage'
import SystemHealthPage from './pages/SystemHealthPage'
import { useAuthStore } from './store/store'
import Chatbot from './components/Chatbot'

function RequireAuth({ children }: { children: ReactElement }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public landing and auth forms */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Core application routes (auth required) */}
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/risk" element={<RiskPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/forecast" element={<ForecastPage />} />
          <Route path="/simulation" element={<SimulationPage />} />
          <Route path="/cascade" element={<CascadePage />} />
          <Route path="/evacuation" element={<EvacuationPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/infrastructure" element={<InfrastructurePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/health" element={<SystemHealthPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <Chatbot />
    </BrowserRouter>
  )
}
