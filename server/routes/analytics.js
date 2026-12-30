import express from 'express'
import { readStore, writeStore } from '../services/store.js'

const router = express.Router()

const ALLOWED_EVENTS = new Set([
  'page_view',
  'view_menu',
  'view_item',
  'add_to_cart',
  'begin_checkout',
  'purchase',
  'whatsapp_order',
])

const ALLOWED_SOURCES = new Set(['Google', 'Facebook', 'WhatsApp', 'Directo', 'Instagram', 'QR'])

export function getDefaultAnalytics() {
  return {
    totals: {
      page_view: 0,
      view_menu: 0,
      view_item: 0,
      add_to_cart: 0,
      begin_checkout: 0,
      purchase: 0,
      whatsapp_order: 0,
    },
    bySource: {
      Google: 0,
      Facebook: 0,
      WhatsApp: 0,
      Directo: 0,
      Instagram: 0,
      QR: 0,
    },
    recent: [],
  }
}

router.post('/analytics/event', (req, res) => {
  const event = String(req.body?.event || '')
  if (!ALLOWED_EVENTS.has(event)) {
    return res.status(400).json({ error: 'Evento de analítica no válido.' })
  }
  const rawSource = String(req.body?.source || 'Directo')
  const source = ALLOWED_SOURCES.has(rawSource) ? rawSource : 'Directo'
  const path = String(req.body?.path || '/').slice(0, 80)

  const store = readStore('analytics', getDefaultAnalytics())
  store.totals[event] = (store.totals[event] || 0) + 1
  if (event === 'page_view') {
    store.bySource[source] = (store.bySource[source] || 0) + 1
  }
  store.recent.unshift({
    event,
    source,
    path,
    at: new Date().toISOString(),
  })
  store.recent = store.recent.slice(0, 100)
  writeStore('analytics', store)

  return res.status(204).end()
})

export default router
