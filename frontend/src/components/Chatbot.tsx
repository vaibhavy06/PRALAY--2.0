import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, X, Send, ShieldAlert } from 'lucide-react'
import { assistantApi } from '../services/api'
import { useAppStore } from '../store/store'

interface Msg { role: 'user' | 'assistant'; text: string; meta?: string }

const SUGGESTIONS = [
  'What is the current weather in Uttarakhand?',
  'What are the latest disaster alerts?',
  'What should I do during a flood?',
  'How can I prepare for a landslide?',
  'Find safer evacuation routes.',
  'Show high-risk areas.',
]

const EMERGENCY_RE = /\b(flood|landslide|emergency|evacuat|trapped|injured|missing|cloudburst|quake|earthquake)\b/i

export default function Chatbot() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [typing, setTyping] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const selectedRegion = useAppStore((s) => s.selectedRegion)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, typing, open])

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || typing) return
    setInput('')
    setMsgs((m) => [...m, { role: 'user', text: q }])
    setTyping(true)
    try {
      const res = await assistantApi.query({ query: q, region_code: selectedRegion })
      const d = res.data ?? {}
      let reply = d.grounded_response ?? d.response ?? d.answer ?? 'No response generated.'
      reply = reply.replace(/\*\*/g, '')
      if (EMERGENCY_RE.test(q)) {
        reply += '\n\n⚠ For a real emergency call **112** (national emergency) or **108** (ambulance). PRALAY is a decision-support prototype, not an official alert channel.'
      }
      const meta = [d.category, d.data_classification].filter(Boolean).join(' • ')
      setMsgs((m) => [...m, { role: 'assistant', text: reply, meta }])
    } catch {
      setMsgs((m) => [...m, {
        role: 'assistant',
        text: 'PRALAY Assistant is unavailable right now — the backend service could not be reached. Please try again later or contact your district emergency authority.',
      }])
    } finally {
      setTyping(false)
    }
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 right-4 z-[9999] w-[min(92vw,400px)] h-[560px] max-h-[75vh] flex flex-col rounded-2xl border border-[#2b4a73] bg-[#0b1a2e]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#102A43] border-b border-[#2b4a73]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#174A7E] flex items-center justify-center">
                  <Bot size={18} className="text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white leading-tight">PRALAY AI ASSISTANT</div>
                  <div className="text-[10px] text-sky-300/80">Grounded on project telemetry</div>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white p-1" aria-label="Close assistant">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
              {msgs.length === 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    I answer using PRALAY's live project telemetry (demo data). For real emergencies call <strong className="text-red-300">112</strong>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#174A7E]/40 border border-[#2b4a73] text-sky-200 hover:bg-[#174A7E]/70 transition-colors text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#174A7E] text-white'
                      : 'bg-[#13293f] text-slate-100 border border-[#2b4a73]/60'
                  }`}>
                    {m.text}
                    {m.meta && <div className="mt-1.5 text-[9px] font-mono text-slate-400 uppercase tracking-wide">{m.meta}</div>}
                    {m.role === 'assistant' && (
                      <div className="mt-1 flex items-center gap-1 text-[9px] text-slate-500">
                        <ShieldAlert size={9} /> Decision support only — not an official alert
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {typing && (
                <div className="flex justify-start">
                  <div className="bg-[#13293f] border border-[#2b4a73]/60 rounded-xl px-3 py-2 flex gap-1">
                    {[0, 1, 2].map((d) => (
                      <motion.span
                        key={d}
                        className="w-1.5 h-1.5 rounded-full bg-sky-400"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 1, repeat: Infinity, delay: d * 0.2 }}
                      />
                    ))}
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); send(input) }}
              className="flex items-center gap-2 p-3 border-t border-[#2b4a73] bg-[#0b1a2e]"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about weather, risk, evacuation…"
                className="flex-1 bg-[#13293f] border border-[#2b4a73] rounded-lg px-3 py-2 text-[13px] text-white placeholder-slate-500 focus:outline-none focus:border-[#3b6ea5]"
              />
              <button
                type="submit"
                disabled={!input.trim() || typing}
                className="w-9 h-9 rounded-lg bg-[#174A7E] hover:bg-[#1f5c9e] disabled:opacity-40 flex items-center justify-center text-white transition-colors"
                aria-label="Send"
              >
                <Send size={15} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-[9998] w-14 h-14 rounded-full bg-[#D62828] hover:bg-[#b91f1f] shadow-xl shadow-red-900/40 flex items-center justify-center text-white"
        aria-label="Open PRALAY AI Assistant"
      >
        {open ? <X size={24} /> : <Bot size={24} />}
        {!open && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#0b1a2e] animate-pulse" />
        )}
      </motion.button>
    </>
  )
}
