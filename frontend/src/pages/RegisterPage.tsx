import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/store'
import { authApi } from '../services/api'
import { motion } from 'framer-motion'
import { Zap, Mail, Lock, User, AlertCircle, Eye, EyeOff, Building } from 'lucide-react'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const [form, setForm] = useState({ email: '', username: '', full_name: '', password: '', organization: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { setAuth, setTokens } = useAuthStore()
  const navigate = useNavigate()

  const handleChange = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await authApi.register(form)
      const loginRes = await authApi.login({ email: form.email, password: form.password })
      const { access_token, refresh_token } = loginRes.data
      // Persist tokens BEFORE calling authenticated endpoints
      setTokens(access_token, refresh_token)
      const meRes = await authApi.me()
      setAuth(meRes.data, access_token, refresh_token)
      toast.success('Account created! Welcome to PRALAY.')
      navigate('/dashboard')
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      const msg = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: any) => d?.msg ?? String(d)).join(', ')
          : (detail?.message ?? 'Registration failed. Check input or backend connectivity.')
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const fields = [
    { key: 'email', label: 'Email', type: 'email', icon: Mail, placeholder: 'you@example.com', required: true },
    { key: 'username', label: 'Username', type: 'text', icon: User, placeholder: 'johndoe', required: true },
    { key: 'full_name', label: 'Full Name', type: 'text', icon: User, placeholder: 'John Doe', required: false },
    { key: 'organization', label: 'Organization', type: 'text', icon: Building, placeholder: 'Disaster Management Authority', required: false },
  ]

  return (
    <div className="min-h-screen bg-[#020409] flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0">
        <div className="absolute top-1/3 left-1/3 w-64 h-64 rounded-full bg-[rgba(21,58,128,0.08)] blur-[80px]" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(59,109,196,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(59,109,196,0.03) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[rgba(21,58,128,0.4)] border border-[rgba(59,109,196,0.4)] mb-4">
            <Zap size={22} className="text-[#6a96e0]" />
          </div>
          <h1 className="text-2xl font-bold text-[#a8c3f0] font-['Outfit'] tracking-widest">PRALAY</h1>
          <p className="text-xs text-[#3b6dc4] tracking-wider mt-1">REQUEST ACCESS</p>
        </div>

        <div className="glass-card p-7">
          <h2 className="text-base font-semibold text-[#e2e8f0] mb-6">Create your account</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)]">
                <AlertCircle size={14} className="text-red-400 shrink-0" />
                <p className="text-xs text-red-400">{error}</p>
              </div>
            )}

            {fields.map(({ key, label, type, icon: Icon, placeholder, required }) => (
              <div key={key}>
                <label className="block text-xs text-[#4a6080] mb-1.5 font-medium">{label}</label>
                <div className="relative">
                  <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3b6dc4]" />
                  <input
                    id={`register-${key}`}
                    type={type}
                    value={form[key as keyof typeof form]}
                    onChange={handleChange(key)}
                    required={required}
                    placeholder={placeholder}
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-[rgba(7,20,40,0.8)] border border-[rgba(59,109,196,0.2)] rounded-lg text-[#e2e8f0] placeholder-[#1d4ea6] focus:outline-none focus:border-[rgba(59,109,196,0.5)] transition-colors"
                  />
                </div>
              </div>
            ))}

            <div>
              <label className="block text-xs text-[#4a6080] mb-1.5 font-medium">Password</label>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3b6dc4]" />
                <input
                  id="register-password"
                  type={showPwd ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange('password')}
                  required
                  minLength={8}
                  placeholder="Min 8 characters"
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-[rgba(7,20,40,0.8)] border border-[rgba(59,109,196,0.2)] rounded-lg text-[#e2e8f0] placeholder-[#1d4ea6] focus:outline-none focus:border-[rgba(59,109,196,0.5)] transition-colors"
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#3b6dc4] hover:text-[#6a96e0]">
                  {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              id="register-submit"
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[rgba(21,58,128,0.7)] border border-[rgba(59,109,196,0.4)] text-[#a8c3f0] rounded-lg text-sm font-semibold hover:bg-[rgba(29,78,166,0.8)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating account...' : 'Create Account & Enter'}
            </button>

            <button
              type="button"
              onClick={() => {
                useAuthStore.getState().enterDemoMode()
                toast.success('Demo mode enabled — exploring without registration')
                navigate('/dashboard')
              }}
              className="w-full py-2.5 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300 rounded-lg text-xs font-semibold transition-all mt-2"
            >
              Enter Demo Mode →
            </button>
          </form>

          <p className="text-center text-xs text-[#3b6dc4] mt-5">
            Have an account?{' '}
            <Link to="/login" className="text-[#6a96e0] hover:text-[#a8c3f0] transition-colors">Sign in</Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
