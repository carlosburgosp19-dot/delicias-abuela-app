import crypto from 'node:crypto'
import express from 'express'
import {
  SESSION_COOKIE,
  authenticateStaff,
  hashPassword,
  signJwt,
  readStaffSession,
  requireStaff,
  requireAdmin,
  getAdminEmail,
} from '../middleware/auth.js'
import { loginRateLimit, recordLoginFailure, resetLoginFailures } from '../middleware/rateLimit.js'
import { readStore, writeStore } from '../services/store.js'
import { findZoneById } from '../../shared/zones.js'
import { getDefaultAnalytics } from './analytics.js'
import { getMergedMenu } from './orders.js'

const router = express.Router()

const ALLOWED_ORDER_STATUS = new Set(['PENDING', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'])
const ALLOWED_ROLES = new Set(['admin', 'mesero'])

function sanitizeUser(u) {
  const { passwordHash: _omit, ...rest } = u
  return rest
}

router.post('/auth/login', loginRateLimit, (req, res) => {
  const { email, password } = req.body || {}
  const user = authenticateStaff(email, password)
  if (!user) {
    const fail = recordLoginFailure(req)
    return res.status(fail.locked ? 429 : 401).json({
      error: fail.locked
        ? 'Demasiados intentos. Prueba otra vez dentro de 15 minutos.'
        : 'Correo o contraseña incorrectos.',
      remainingAttempts: Math.max(0, 5 - fail.count),
    })
  }

  resetLoginFailures(req)
  const token = signJwt({ sub: user.id, name: user.name, email: user.email, role: user.role })
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  })
  return res.json({
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    admin: user.role === 'admin' ? { email: user.email } : null,
  })
})

router.post('/auth/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' })
  return res.json({ ok: true })
})

router.get('/auth/me', (req, res) => {
  const session = readStaffSession(req)
  if (!session) return res.json({ authenticated: false })
  return res.json({
    authenticated: true,
    user: {
      id: session.sub,
      name: session.name || session.email,
      email: session.email,
      role: session.role,
    },
    admin: session.role === 'admin' ? { email: session.email } : null,
  })
})

// ---- Vista operativa para meseros y admin (SIN gastos, SIN analítica, SIN ingresos globales) ----
router.get('/pos/overview', requireStaff, (_req, res) => {
  const orders = readStore('orders', []).map(({ accessToken: _omit, ...rest }) => rest)
  const bookings = readStore('bookings', [])
  const menu = getMergedMenu()

  return res.json({
    menu,
    orders: orders.slice(0, 100),
    bookings: bookings.slice(0, 50),
  })
})

// ---- Vista completa exclusiva para Administrador ----
router.get('/admin/overview', requireAdmin, (_req, res) => {
  const analytics = readStore('analytics', getDefaultAnalytics())
  const orders = readStore('orders', []).map(({ accessToken: _omit, ...rest }) => rest)
  const bookings = readStore('bookings', [])
  const expenses = readStore('expenses', [])
  const users = readStore('users', []).map(sanitizeUser)
  const menu = getMergedMenu()

  return res.json({
    analytics,
    orders: orders.slice(0, 100),
    bookings: bookings.slice(0, 50),
    expenses: expenses.slice(0, 100),
    users,
    menu,
    stats: {
      totalOrders: orders.length,
      paidOrders: orders.filter((o) => o.paymentStatus === 'PAID').length,
      revenue: orders.filter((o) => o.paymentStatus === 'PAID').reduce((sum, o) => sum + (o.total || 0), 0),
      totalExpenses: expenses.reduce((sum, e) => sum + (e.amount || 0), 0),
      totalBookings: bookings.length,
    },
  })
})

// ---- POST /api/admin/pos-order (meseros y admin — precios siempre calculados en servidor) ----
const POS_ALLOWED_MODES = new Set(['En mesa', 'Para llevar', 'Domicilio'])
router.post('/admin/pos-order', requireStaff, (req, res) => {
  const {
    mode = 'En mesa',
    table = '',
    customerName = 'Cliente en salón',
    zoneId = '',
    address = '',
    paymentMethod = 'Efectivo',
    paid = true,
    notes = '',
    items: rawItems,
  } = req.body || {}

  if (!POS_ALLOWED_MODES.has(mode)) {
    return res.status(400).json({ error: 'Modalidad de orden no válida.' })
  }
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return res.status(400).json({ error: 'Agrega al menos un plato a la orden.' })
  }

  const currentMenu = getMergedMenu()
  const lookup = new Map(currentMenu.map((item) => [item.id, item]))
  const verifiedItems = []
  let subtotal = 0

  for (const line of rawItems) {
    const id = String(line?.id || '')
    const qty = Number(line?.qty)
    const product = lookup.get(id)
    if (!product) {
      return res.status(400).json({ error: `El producto "${id}" no existe.` })
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      return res.status(400).json({ error: `Cantidad inválida para "${product.name}".` })
    }
    const lineTotal = product.price * qty
    subtotal += lineTotal
    verifiedItems.push({
      id: product.id,
      name: product.name,
      unitPrice: product.price,
      qty,
      lineTotal,
    })
  }

  let zone = null
  let delivery = 0
  if (mode === 'Domicilio' && zoneId) {
    zone = findZoneById(zoneId)
    if (zone) delivery = zone.fee
  }
  const total = subtotal + delivery
  const isPaid = Boolean(paid)
  const order = {
    id: `POS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    accessToken: crypto.randomBytes(24).toString('hex'),
    channel: 'pos',
    createdBy: req.user?.name || req.user?.email || 'Personal',
    createdAt: new Date().toISOString(),
    status: isPaid ? 'PREPARING' : 'PENDING',
    paymentStatus: isPaid ? 'PAID' : 'UNPAID',
    paymentFlow: 'pos',
    paymentMethod: String(paymentMethod || 'Efectivo').slice(0, 40),
    paymentReference: null,
    mode,
    customer: {
      name: String(customerName || 'Cliente en salón').trim().slice(0, 60) || 'Cliente en salón',
      address: String(address || '').trim().slice(0, 120),
      table: mode === 'En mesa' ? String(table || '').replace(/\D/g, '').slice(0, 3) : '',
      zone: zone ? { id: zone.id, name: zone.name, postalCode: zone.postalCode, fee: zone.fee } : null,
    },
    items: verifiedItems,
    subtotal,
    delivery,
    total,
    currency: 'COP',
    notes: String(notes || '').trim().slice(0, 200),
  }

  const orders = readStore('orders', [])
  orders.unshift(order)
  writeStore('orders', orders.slice(0, 500))

  const { accessToken: _omit, ...sanitized } = order
  return res.status(201).json({ order: sanitized })
})

// ---- Actualizar estado / cobrar pedido (meseros y admin) ----
router.patch('/admin/orders/:id/status', requireStaff, (req, res) => {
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

router.patch('/admin/orders/:id/pay', requireStaff, (req, res) => {
  const id = String(req.params.id || '')
  const method = String(req.body?.paymentMethod || 'Efectivo').slice(0, 40)
  const orders = readStore('orders', [])
  const idx = orders.findIndex((o) => o.id === id)
  if (idx === -1) return res.status(404).json({ error: 'Pedido no encontrado.' })
  orders[idx].paymentStatus = 'PAID'
  orders[idx].paymentMethod = method
  if (orders[idx].status === 'PENDING') orders[idx].status = 'PREPARING'
  writeStore('orders', orders)
  const { accessToken: _omit, ...sanitized } = orders[idx]
  return res.json({ order: sanitized })
})

// ---- Inventario (SOLO admin) ----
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

// ---- Gastos diarios de caja (SOLO admin) ----
router.get('/admin/expenses', requireAdmin, (_req, res) => {
  res.json({ expenses: readStore('expenses', []) })
})

router.post('/admin/expenses', requireAdmin, (req, res) => {
  const description = String(req.body?.description || '').trim().slice(0, 120)
  const category = String(req.body?.category || 'Insumos').trim().slice(0, 40)
  const amount = Math.round(Number(req.body?.amount))
  if (!description) {
    return res.status(400).json({ error: 'Escribe el concepto del gasto.' })
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
    return res.status(400).json({ error: 'Ingresa un valor válido mayor a cero.' })
  }
  const expense = {
    id: `GAS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    description,
    category,
    amount,
    createdAt: new Date().toISOString(),
  }
  const expenses = readStore('expenses', [])
  expenses.unshift(expense)
  writeStore('expenses', expenses.slice(0, 500))
  return res.status(201).json({ expense })
})

router.delete('/admin/expenses/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id || '')
  const expenses = readStore('expenses', [])
  const next = expenses.filter((e) => e.id !== id)
  if (next.length === expenses.length) {
    return res.status(404).json({ error: 'Gasto no encontrado.' })
  }
  writeStore('expenses', next)
  return res.json({ ok: true })
})

// ---- Gestión de empleados y roles (SOLO admin) ----
router.get('/admin/users', requireAdmin, (_req, res) => {
  const users = readStore('users', []).map(sanitizeUser)
  return res.json({ users })
})

router.post('/admin/users', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60)
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 100)
  const password = String(req.body?.password || '')
  const role = String(req.body?.role || 'mesero')

  if (name.length < 2) {
    return res.status(400).json({ error: 'Ingresa el nombre del empleado.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' })
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' })
  }
  if (!ALLOWED_ROLES.has(role)) {
    return res.status(400).json({ error: 'Rol no válido. Usa "mesero" o "admin".' })
  }
  if (email === getAdminEmail()) {
    return res.status(409).json({ error: 'Ese correo pertenece al administrador principal.' })
  }

  const users = readStore('users', [])
  if (users.some((u) => String(u.email || '').toLowerCase() === email)) {
    return res.status(409).json({ error: 'Ya existe un empleado con ese correo.' })
  }

  const user = {
    id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    name,
    email,
    role,
    active: true,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  }

  users.unshift(user)
  writeStore('users', users)
  return res.status(201).json({ user: sanitizeUser(user) })
})

router.patch('/admin/users/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id || '')
  const users = readStore('users', [])
  const idx = users.findIndex((u) => u.id === id)
  if (idx === -1) return res.status(404).json({ error: 'Usuario no encontrado.' })

  if (typeof req.body?.active === 'boolean') {
    users[idx].active = req.body.active
  }
  if (req.body?.role && ALLOWED_ROLES.has(String(req.body.role))) {
    users[idx].role = String(req.body.role)
  }
  if (req.body?.password !== undefined && String(req.body.password).length > 0) {
    const newPass = String(req.body.password)
    if (newPass.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' })
    }
    users[idx].passwordHash = hashPassword(newPass)
  }

  writeStore('users', users)
  return res.json({ user: sanitizeUser(users[idx]) })
})

router.delete('/admin/users/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id || '')
  const users = readStore('users', [])
  const next = users.filter((u) => u.id !== id)
  if (next.length === users.length) {
    return res.status(404).json({ error: 'Usuario no encontrado.' })
  }
  writeStore('users', next)
  return res.json({ ok: true })
})

export default router
