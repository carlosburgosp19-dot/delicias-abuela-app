import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { loadOptionalGaScript, trackEvent } from '@/utils/analytics'

const STORAGE_KEY = 'abuela_cookie_consent_v1'
const CookieConsentContext = createContext(null)

function readConsent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { decided: false, essential: true, analytics: false }
    const parsed = JSON.parse(raw)
    return {
      decided: Boolean(parsed?.decided),
      essential: true,
      analytics: Boolean(parsed?.analytics),
    }
  } catch {
    return { decided: false, essential: true, analytics: false }
  }
}

export function CookieConsentProvider({ children }) {
  const [consent, setConsent] = useState(readConsent)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    if (consent.decided && consent.analytics) {
      loadOptionalGaScript()
    }
  }, [consent])

  const saveConsent = useCallback((analyticsEnabled) => {
    const next = { decided: true, essential: true, analytics: Boolean(analyticsEnabled), updatedAt: new Date().toISOString() }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
    setConsent(next)
    setSettingsOpen(false)
    if (next.analytics) {
      loadOptionalGaScript()
      trackEvent('page_view', { trigger: 'consent_accepted' })
    }
  }, [])

  const acceptAll = useCallback(() => saveConsent(true), [saveConsent])
  const rejectAll = useCallback(() => saveConsent(false), [saveConsent])
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  const value = useMemo(
    () => ({ consent, settingsOpen, acceptAll, rejectAll, saveConsent, openSettings, closeSettings }),
    [consent, settingsOpen, acceptAll, rejectAll, saveConsent, openSettings, closeSettings]
  )

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext)
  if (!ctx) throw new Error('useCookieConsent debe usarse dentro de CookieConsentProvider')
  return ctx
}
