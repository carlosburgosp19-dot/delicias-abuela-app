import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Cookie, Settings2, X } from 'lucide-react'
import { useCookieConsent } from '@/context/CookieConsentContext'

function CookieSettingsModal({ initialAnalytics, rejectAll, saveConsent, closeSettings }) {
  const [analyticsDraft, setAnalyticsDraft] = useState(initialAnalytics)

  return (
    <>
      <motion.div
        key="cookie-modal-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeSettings}
        className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        key="cookie-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Configurar cookies"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[420px] z-[90] bg-[#151412] border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-[#F6F2EA] text-base">Configuración de cookies</h2>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Cerrar configuración de cookies"
            className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#B8B0A4] hover:text-[#F6F2EA]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0B0A09] border border-white/10 flex items-center justify-between gap-3">
            <div>
              <p className="font-body font-bold text-[#F6F2EA]">Técnicas / esenciales</p>
              <p className="text-[#B8B0A4] text-[11px] mt-0.5">Necesarias para el carrito y esta preferencia.</p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#10B981] shrink-0">Siempre activas</span>
          </div>

          <label className="p-3 rounded-xl bg-[#0B0A09] border border-white/10 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="font-body font-bold text-[#F6F2EA]">Analítica y embudo</p>
              <p className="text-[#B8B0A4] text-[11px] mt-0.5">Miden qué secciones se visitan para mejorar el servicio.</p>
            </div>
            <input
              type="checkbox"
              checked={analyticsDraft}
              onChange={(e) => setAnalyticsDraft(e.target.checked)}
              className="w-5 h-5 accent-[#D89A52] shrink-0"
            />
          </label>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={rejectAll}
            className="flex-1 btn-ghost text-xs py-2.5"
          >
            Rechazar opcionales
          </button>
          <button
            type="button"
            onClick={() => saveConsent(analyticsDraft)}
            className="flex-1 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2.5 rounded-lg hover:bg-[#C6863E] transition-colors min-h-[44px]"
          >
            Guardar
          </button>
        </div>
      </motion.div>
    </>
  )
}

export default function CookieBanner() {
  const { consent, settingsOpen, acceptAll, rejectAll, saveConsent, openSettings, closeSettings } = useCookieConsent()
  const showBanner = !consent.decided && !settingsOpen

  return (
    <>
      <AnimatePresence>
        {showBanner && (
          <motion.div
            key="cookie-banner"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            role="dialog"
            aria-label="Preferencias de cookies"
            className="fixed bottom-4 left-4 right-4 sm:left-4 sm:right-auto sm:max-w-md z-[65] bg-[#151412] border border-white/15 rounded-2xl p-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <span className="shrink-0 w-9 h-9 rounded-full bg-[#D89A52]/15 text-[#D89A52] flex items-center justify-center">
                <Cookie size={18} />
              </span>
              <div className="min-w-0 space-y-2">
                <h2 className="font-display font-semibold text-[#F6F2EA] text-sm">Usamos cookies</h2>
                <p className="text-[11px] text-[#B8B0A4] leading-relaxed">
                  Las cookies técnicas mantienen tu carrito. Las de analítica <strong className="text-[#F6F2EA]">NO se cargan</strong> hasta que las aceptes.{' '}
                  <Link to="/cookies" className="text-[#D89A52] hover:underline">
                    Ver política
                  </Link>
                  .
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={acceptAll}
                    className="flex-1 min-w-[90px] bg-[#D89A52] text-[#11100E] font-body font-bold text-[11px] px-3 py-2 rounded-lg hover:bg-[#C6863E] transition-colors"
                  >
                    Aceptar
                  </button>
                  <button
                    type="button"
                    onClick={rejectAll}
                    className="flex-1 min-w-[90px] border border-white/25 text-[#F6F2EA] font-body font-bold text-[11px] px-3 py-2 rounded-lg hover:bg-white/10 transition-colors"
                  >
                    Rechazar
                  </button>
                  <button
                    type="button"
                    onClick={openSettings}
                    className="inline-flex items-center justify-center gap-1 border border-white/15 text-[#B8B0A4] font-body text-[11px] px-3 py-2 rounded-lg hover:text-[#F6F2EA] transition-colors"
                  >
                    <Settings2 size={12} /> Configurar
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settingsOpen && (
          <CookieSettingsModal
            key="cookie-modal-wrap"
            initialAnalytics={consent.analytics}
            rejectAll={rejectAll}
            saveConsent={saveConsent}
            closeSettings={closeSettings}
          />
        )}
      </AnimatePresence>
    </>
  )
}
