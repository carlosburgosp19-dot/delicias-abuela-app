import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, Share, PlusSquare, X } from 'lucide-react'

function checkIsStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  )
}

function checkIsIOS() {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream
}

export default function InstallAppButton({ variant = 'header', onAfterAction }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [installed, setInstalled] = useState(checkIsStandalone)
  const [iosGuideOpen, setIosGuideOpen] = useState(false)
  const isIOS = checkIsIOS()

  useEffect(() => {
    if (installed) return undefined

    const onBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    const onAppInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [installed])

  if (installed) return null

  const canShow = Boolean(deferredPrompt) || isIOS
  if (!canShow) return null

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice.catch(() => {})
      setDeferredPrompt(null)
      if (onAfterAction) onAfterAction()
      return
    }
    if (isIOS) {
      setIosGuideOpen(true)
    }
  }

  const buttonClass =
    variant === 'menu'
      ? 'flex items-center gap-2 text-left py-2.5 px-2 rounded-lg text-[#D89A52] hover:bg-white/5 w-full'
      : variant === 'footer'
        ? 'inline-flex items-center gap-1.5 text-[#D89A52] hover:underline'
        : 'hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D89A52]/40 bg-[#D89A52]/10 text-[#D89A52] text-[11px] font-body font-bold hover:bg-[#D89A52] hover:text-[#11100E] transition-colors shrink-0'

  return (
    <>
      <button type="button" onClick={handleInstall} className={buttonClass}>
        <Download size={variant === 'footer' ? 12 : 14} strokeWidth={2.2} />
        <span>Instalar app</span>
      </button>

      <AnimatePresence>
        {iosGuideOpen && (
          <>
            <motion.div
              key="ios-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIosGuideOpen(false)}
              className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              key="ios-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Cómo instalar la app en iPhone o iPad"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[380px] z-[90] bg-[#151412] border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4 text-left"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-[#F6F2EA] text-base">
                  Instala De la Abuela en tu iPhone
                </h2>
                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  aria-label="Cerrar instrucciones"
                  className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#B8B0A4] hover:text-[#F6F2EA]"
                >
                  <X size={16} />
                </button>
              </div>
              <ol className="space-y-3 text-xs text-[#B8B0A4] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-[#D89A52]/15 text-[#D89A52] flex items-center justify-center shrink-0">
                    <Share size={14} />
                  </span>
                  <span>
                    <strong className="text-[#F6F2EA]">1.</strong> Pulsa el botón <strong className="text-[#F6F2EA]">Compartir</strong> en la barra de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-[#D89A52]/15 text-[#D89A52] flex items-center justify-center shrink-0">
                    <PlusSquare size={14} />
                  </span>
                  <span>
                    <strong className="text-[#F6F2EA]">2.</strong> Selecciona <strong className="text-[#F6F2EA]">Añadir a pantalla de inicio</strong> y confirma.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => {
                  setIosGuideOpen(false)
                  if (onAfterAction) onAfterAction()
                }}
                className="w-full bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2.5 rounded-lg hover:bg-[#C6863E] transition-colors min-h-[42px]"
              >
                Entendido
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
