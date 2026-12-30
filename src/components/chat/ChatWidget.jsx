import { useState, useRef, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MessageSquareText, X, Send, Sparkles, ShieldCheck } from 'lucide-react'

const SESSION_KEY = 'abuela_chat_session_id'

function getSessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY)
    if (!id) {
      id = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      localStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return 'web_anon'
  }
}

const QUICK_PROMPTS = [
  '¿Cuáles son sus horarios?',
  'Zonas y precios de domicilio',
  'Quiero reservar mesa',
]

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: '¡Hola! Soy el asistente IA de Delicias De la Abuela. Pregúntame por la carta, domicilios por barrio, horarios o reservas de mesa.',
    },
  ])
  const endRef = useRef(null)

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const sendMessage = async (rawText) => {
    const text = String(rawText ?? input).trim()
    if (!text || loading) return
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', text }])
    setLoading(true)
    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: getSessionId(), message: text }),
      })
      const data = await resp.json()
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data?.error || 'No pude responder ahora mismo. Intenta en unos segundos.' },
        ])
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.reply, blocked: Boolean(data.blocked) },
        ])
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'El asistente no está disponible en este momento. Puedes escribirnos por WhatsApp al 321 4264440.' },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            key="chat-fab"
            type="button"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => setOpen(true)}
            aria-label="Abrir asistente IA"
            className="fixed bottom-20 right-4 sm:bottom-5 sm:right-5 z-[52] flex items-center gap-2 bg-[#151412] text-[#F6F2EA] border border-[#D89A52]/50 px-4 py-3 rounded-full shadow-2xl shadow-black/60 hover:bg-[#D89A52] hover:text-[#11100E] transition-colors"
          >
            <MessageSquareText size={18} strokeWidth={2} />
            <span className="text-xs font-body font-bold hidden sm:inline">Asistente IA</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            key="chat-panel"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            role="dialog"
            aria-label="Asistente IA de Delicias De la Abuela"
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[360px] h-[500px] max-h-[80dvh] z-[68] bg-[#151412] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-3.5 bg-[#0E0D0C] border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#D89A52]/20 text-[#D89A52] flex items-center justify-center shrink-0">
                  <Sparkles size={15} />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="font-display font-bold text-[#F6F2EA] text-sm truncate">Asistente de La Abuela</p>
                  <p className="flex items-center gap-1 text-[10px] text-[#10B981]">
                    <ShieldCheck size={10} /> IA protegida · Con memoria
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar chat"
                className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#B8B0A4] hover:text-[#F6F2EA]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-xl px-3 py-2 leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#D89A52] text-[#11100E] font-medium'
                        : m.blocked
                          ? 'bg-red-950/60 border border-red-400/30 text-red-100'
                          : 'bg-[#0B0A09] border border-white/10 text-[#F6F2EA]'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="text-[11px] text-[#B8B0A4] italic px-1">Escribiendo…</div>
              )}
              <div ref={endRef} />
            </div>

            <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="shrink-0 text-[10px] font-body border border-white/15 bg-[#0B0A09] text-[#B8B0A4] hover:text-[#D89A52] hover:border-[#D89A52]/40 px-2.5 py-1.5 rounded-full transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                sendMessage()
              }}
              className="p-2.5 border-t border-white/10 flex gap-2 bg-[#0E0D0C]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu consulta…"
                aria-label="Mensaje para el asistente"
                className="flex-1 bg-[#151412] border border-white/10 rounded-lg px-3 py-2 text-xs text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
                maxLength={500}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Enviar mensaje"
                className="w-9 h-9 rounded-lg bg-[#D89A52] text-[#11100E] flex items-center justify-center shrink-0 hover:bg-[#C6863E] disabled:opacity-40 transition-colors"
              >
                <Send size={15} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
