import express from 'express'
import {
  SESSION_COOKIE,
  verifyAdminCredentials,
  signJwt,
  readAdminSession,
  requireAdmin,
  getAdminEmail,
} from '../middleware/auth.js'
import { loginRateLimit, recordLoginFailure, resetLoginFailures } from '../middleware/rateLimit.js'
import { readStore, writeStore } from '../services/store.js'
import { getDefaultAnalytics } from './analytics.js'
import { getMergedMenu } from './orders.js'

const router = express.Router()

const ALLOWED_ORDER_STATUS = new Set(['PENDING', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'])

router.post('/auth/login', loginRateLimit, (req, res) => {
  const { email, password } = req.body || {}
  if (!verifyAdminCredentials(email, password)) {
    const fail = recordLoginFailure(req)
    return res.status(fail.locked ? 429 : 401).json({
      error: fail.locked
        ? 'Demasiados intentos. Prueba otra vez dentro de 15 minutos.'
        : 'Correo o contraseña incorrectos.',
      remainingAttempts: Math.max(0, 5 - fail.count),
    })
  }

  resetLoginFailures(req)
  const adminEmail = getAdminEmail()
  const token = signJwt({ sub: adminEmail, email: adminEmail, role: 'admin' })
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  })
  return res.json({ ok: true, admin: { email: adminEmail } })
})

router.post('/auth/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' })
  return res.json({ ok: true })
})

router.get('/auth/me', (req, res) => {
  const session = readAdminSession(req)
  if (!session) return res.json({ authenticated: false })
  return res.json({ authenticated: true, admin: { email: session.email } })
})

// Protected admin endpoints (Video 4 #1)
router.get('/admin/overview', requireAdmin, (_req, res) => {
  const analytics = readStore('analytics', getDefaultAnalytics())
  const orders = readStore('orders', []).map(({ accessToken: _omit, ...rest }) => rest)
  const bookings = readStore('bookings', [])
  const menu = getMergedMenu()

  return res.json({
    analytics,
    orders: orders.slice(0, 50),
    bookings: bookings.slice(0, 50),
    menu,
    stats: {
      totalOrders: orders.length,
      paidOrders: orders.filter((o) => o.paymentStatus === 'PAID').length,
      revenue: orders.filter((o) => o.paymentStatus === 'PAID').reduce((sum, o) => sum + (o.total || 0), 0),
      totalBookings: bookings.length,
    },
  })
})

router.patch('/admin/menu/:id/availability', requireAdmin, (req, res) => {
  const id = String(req.params.id || '')
  const available = Boolean(req.body?.available)
  const menu = getMergedMenu()
  const item = menu.find((m) => m.id === id)
  if (!item) {
    return res.status(404).json({ error: 'Plato no encontrado.' })
  }
  const overrides = readStore('menu-overrides', {})
  overrides[id] = { ...(overrides[id] || {}), available }
  writeStore('menu-overrides', overrides)
  return res.json({ id, available })
})

router.patch('/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = String(req.params.id || '')
  const status = String(req.body?.status || '')
  if (!ALLOWED_ORDER_STATUS.has(status)) {
    return res.status(400).json({ error: 'Estado de pedido no válido.' })
  }
  const orders = readStore('orders', [])
  const idx = orders.findIndex((o) => o.id === id)
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido no encontrado.' })
  }
  orders[idx].status = status
  writeStore('orders', orders)
  const { accessToken: _omit, ...sanitized } = orders[idx]
  return res.json({ order: sanitized })
})

export default router
