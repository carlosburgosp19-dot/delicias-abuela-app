// Analítica real bloqueada hasta consentimiento explícito de cookies (Video 2 WEB-ANA & Video 3)

import { isPrivatePath } from '@shared/seo.js'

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

const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim()
let lastTrackedPath = null

/**
 * Google Analytics 4: se carga solo con consentimiento y nunca en páginas internas
 * (/admin, /pos y /pedido, cuya URL lleva el token privado del cliente).
 */
export function syncGoogleAnalytics(pathname = window.location.pathname) {
  if (!GA_ID) return
  const allowed = hasAnalyticsConsent() && !isPrivatePath(pathname)
  window[`ga-disable-${GA_ID}`] = !allowed
  if (!allowed) {
    lastTrackedPath = null
    return
  }

  if (!document.getElementById('ga4-script')) {
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() { window.dataLayer.push(arguments) }
    window.gtag('js', new Date())
    window.gtag('config', GA_ID, { send_page_view: false })
    const script = document.createElement('script')
    script.id = 'ga4-script'
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
    document.head.appendChild(script)
  }

  if (lastTrackedPath === pathname) return
  lastTrackedPath = pathname
  window.gtag('event', 'page_view', { page_title: document.title, page_location: window.location.href })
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
    // page_view lo envía syncGoogleAnalytics; repetirlo aquí contaría cada visita dos veces
    if (event !== 'page_view' && typeof window !== 'undefined' && typeof window.gtag === 'function') {
      const { total, ...params } = meta
      window.gtag('event', event, total === undefined ? params : { ...params, value: total, currency: 'COP' })
    }
  } catch {
    // fail silently
  }
}
