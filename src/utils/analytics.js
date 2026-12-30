// Analítica real bloqueada hasta consentimiento explícito de cookies (Video 2 WEB-ANA & Video 3)

const CONSENT_KEY = 'abuela_cookie_consent_v1'

export function hasAnalyticsConsent() {
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return parsed?.decided === true && parsed?.analytics === true
  } catch {
    return false
  }
}

function detectSource() {
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mesa')) return 'QR'
    const utm = (params.get('utm_source') || '').toLowerCase()
    if (utm.includes('google')) return 'Google'
    if (utm.includes('facebook') || utm.includes('fb')) return 'Facebook'
    if (utm.includes('whatsapp') || utm.includes('wa')) return 'WhatsApp'
    if (utm.includes('instagram') || utm.includes('ig')) return 'Instagram'
    const ref = (document.referrer || '').toLowerCase()
    if (ref.includes('google.')) return 'Google'
    if (ref.includes('facebook.') || ref.includes('fb.')) return 'Facebook'
    if (ref.includes('whatsapp.') || ref.includes('wa.me')) return 'WhatsApp'
    if (ref.includes('instagram.')) return 'Instagram'
  } catch {
    // ignore
  }
  return 'Directo'
}

export function loadOptionalGaScript() {
  if (!hasAnalyticsConsent()) return
  const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID
  if (!measurementId || document.getElementById('ga4-script')) return
  const script = document.createElement('script')
  script.id = 'ga4-script'
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  document.head.appendChild(script)
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() { window.dataLayer.push(arguments) }
  window.gtag('js', new Date())
  window.gtag('config', measurementId, { anonymize_ip: true })
}

export function trackEvent(event, meta = {}) {
  // BLOQUEO REAL: si el usuario NO aceptó cookies de analítica, no se envía nada
  if (!hasAnalyticsConsent()) return
  try {
    const payload = JSON.stringify({
      event,
      source: detectSource(),
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
      meta,
    })
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' })
      navigator.sendBeacon('/api/analytics/event', blob)
    } else {
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {})
    }
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', event, meta)
    }
  } catch {
    // fail silently
  }
}
