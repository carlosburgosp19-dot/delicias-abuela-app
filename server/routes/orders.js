import crypto from 'node:crypto'
import express from 'express'
import { categories, menu as baseMenu } from '../../shared/menu.js'
import { zones, findZoneById } from '../../shared/zones.js'
import { business } from '../../shared/business.js'
import { readStore, writeStore } from '../services/store.js'
import { readAdminSession, safeEqual } from '../middleware/auth.js'

const router = express.Router()

const ALLOWED_MODES = new Set(['Domicilio', 'Recoger en el local', 'En mesa'])
const ALLOWED_ONLINE_METHODS = new Set(['Tarjeta', 'PSE', 'Nequi'])

export function getMergedMenu() {
  const overrides = readStore('menu-overrides', {})
  return baseMenu.map((item) => {
    const ov = overrides[item.id]
    if (!ov) return item
    return {
      ...item,
      available: typeof ov.available === 'boolean' ? ov.available : item.available,
    }
  })
}

function sanitizeOrderForClient(order) {
  const { accessToken: _omit, ...rest } = order
  return rest
}

export function getPaymentCapabilities() {
  const wompiLive = Boolean(
    (process.env.WOMPI_PUBLIC_KEY || '').trim() &&
    (process.env.WOMPI_INTEGRITY_SECRET || '').trim()
  )
  const isProd = process.env.NODE_ENV === 'production'
  const wompiDemoAllowed = !wompiLive && (!isProd || process.env.ALLOW_DEMO_PAYMENTS === 'true')
  const onlineEnabled = wompiLive || wompiDemoAllowed
  return { wompiLive, wompiDemoAllowed, onlineEnabled }
}

// GET /api/menu — carta viva + zonas de domicilio + capacidades de pago
router.get('/menu', (_req, res) => {
  res.json({
    categories,
    zones,
    menu: getMergedMenu(),
    payments: getPaymentCapabilities(),
  })
})

// POST /api/orders — el servidor SIEMPRE calcula los precios y el envío (Video 4 #3)
router.post('/orders', (req, res) => {
  const {
    mode,
    customer = {},
    items: rawItems,
    paymentMethod = 'Efectivo',
    paymentFlow = 'whatsapp',
    notes = '',
  } = req.body || {}

  if (!ALLOWED_MODES.has(mode)) {
    return res.status(400).json({ error: 'Modalidad de pedido no válida.' })
  }
  const customerName = String(customer.name || '').trim().slice(0, 60)
  if (!customerName) {
    return res.status(400).json({ error: 'Ingresa tu nombre para continuar.' })
  }

  let zone = null
  let address = ''
  let table = ''

  if (mode === 'Domicilio') {
    address = String(customer.address || '').trim().slice(0, 120)
    if (!address) {
      return res.status(400).json({ error: 'Ingresa tu dirección o barrio para el domicilio.' })
    }
    zone = findZoneById(customer.zoneId)
    if (!zone) {
      return res.status(400).json({ error: 'Selecciona una zona de entrega válida.' })
    }
  } else if (mode === 'En mesa') {
    table = String(customer.table || '').replace(/\D/g, '').slice(0, 3)
    if (!table) {
      return res.status(400).json({ error: 'Ingresa el número de mesa.' })
    }
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return res.status(400).json({ error: 'Tu carrito está vacío.' })
  }

  const currentMenu = getMergedMenu()
  const lookup = new Map(currentMenu.map((item) => [item.id, item]))

  // Recalcular SIEMPRE desde el servidor — ignoramos cualquier precio o total enviado por el cliente
  const verifiedItems = []
  let subtotal = 0

  for (const line of rawItems) {
    const id = String(line?.id || '')
    const qty = Number(line?.qty)
    const product = lookup.get(id)
    if (!product) {
      return res.status(400).json({ error: `El producto "${id}" no existe en la carta.` })
    }
    if (product.available === false) {
      return res.status(400).json({ error: `El plato "${product.name}" está agotado por el momento.` })
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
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

  const delivery = mode === 'Domicilio' ? zone.fee : 0
  const total = subtotal + delivery

  if (paymentFlow === 'wompi' && !getPaymentCapabilities().onlineEnabled) {
    return res.status(403).json({
      error: 'El pago en línea con Wompi aún no está activado. Por favor usa Pedir por WhatsApp.',
    })
  }

  const orderId = `ORD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
  const accessToken = crypto.randomBytes(24).toString('hex')
  const nowIso = new Date().toISOString()

  const order = {
    id: orderId,
    accessToken,
    createdAt: nowIso,
    status: 'PENDING',
    paymentStatus: 'UNPAID',
    paymentFlow: paymentFlow === 'wompi' ? 'wompi' : 'whatsapp',
    paymentMethod: String(paymentMethod || 'Efectivo').slice(0, 40),
    paymentReference: null,
    mode,
    customer: {
      name: customerName,
      address,
      table,
      zone: zone ? { id: zone.id, name: zone.name, postalCode: zone.postalCode, fee: zone.fee, etaMinutes: zone.etaMinutes } : null,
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

  // Prepare Wompi payment info if requested
  let payment = null
  if (order.paymentFlow === 'wompi') {
    const publicKey = (process.env.WOMPI_PUBLIC_KEY || '').trim()
    const integritySecret = (process.env.WOMPI_INTEGRITY_SECRET || '').trim()
    const amountInCents = total * 100
    const reference = order.id

    if (publicKey && integritySecret) {
      const signature = crypto
        .createHash('sha256')
        .update(`${reference}${amountInCents}COP${integritySecret}`)
        .digest('hex')
      payment = {
        provider: 'wompi',
        demoMode: false,
        env: process.env.WOMPI_ENV === 'production' ? 'production' : 'sandbox',
        publicKey,
        reference,
        amountInCents,
        currency: 'COP',
        signature,
        redirectUrl: `${process.env.APP_URL || ''}/pedido/${order.id}?token=${accessToken}`,
      }
    } else {
      payment = {
        provider: 'wompi',
        demoMode: true,
        reference,
        amountInCents,
        currency: 'COP',
        methods: business.onlinePaymentMethods,
      }
    }
  }

  return res.status(201).json({
    order: sanitizeOrderForClient(order),
    accessToken,
    payment,
    verifiedOnServer: true,
  })
})

// GET /api/orders/:id — Anti-IDOR (Video 4 #2: cada uno ve solo lo suyo)
router.get('/orders/:id', (req, res) => {
  const orderId = String(req.params.id || '')
  const orders = readStore('orders', [])
  const order = orders.find((o) => o.id === orderId)
  if (!order) {
    return res.status(404).json({ error: 'Pedido no encontrado.' })
  }

  const admin = readAdminSession(req)
  const providedToken = String(req.headers['x-order-token'] || req.query.token || '')

  if (!admin && (!providedToken || !safeEqual(providedToken, order.accessToken))) {
    return res.status(403).json({
      error: 'Este pedido no es tuyo. Solo puedes ver tus propios pedidos.',
    })
  }

  return res.json({ order: sanitizeOrderForClient(order) })
})

// POST /api/orders/:id/pay-demo — confirma pago simulado solo cuando está permitido (bloqueado en producción sin llaves)
router.post('/orders/:id/pay-demo', (req, res) => {
  if (!getPaymentCapabilities().wompiDemoAllowed) {
    return res.status(403).json({ error: 'El modo de pago demo está deshabilitado en producción.' })
  }

  const orderId = String(req.params.id || '')
  const providedToken = String(req.headers['x-order-token'] || req.body?.token || '')
  const method = String(req.body?.method || 'Tarjeta')

  if (!ALLOWED_ONLINE_METHODS.has(method)) {
    return res.status(400).json({ error: 'Método de pago en línea no válido.' })
  }

  const orders = readStore('orders', [])
  const idx = orders.findIndex((o) => o.id === orderId)
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido no encontrado.' })
  }
  const order = orders[idx]
  if (!providedToken || !safeEqual(providedToken, order.accessToken)) {
    return res.status(403).json({ error: 'No tienes permiso para pagar este pedido.' })
  }

  order.paymentStatus = 'PAID'
  order.paymentMethod = `Wompi (Demo) · ${method}`
  order.paymentReference = `DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
  order.status = order.status === 'PENDING' ? 'PREPARING' : order.status
  orders[idx] = order
  writeStore('orders', orders)

  return res.json({ order: sanitizeOrderForClient(order) })
})

// POST /api/payments/wompi-webhook — verificación de eventos reales de Wompi
router.post('/payments/wompi-webhook', (req, res) => {
  const eventsSecret = (process.env.WOMPI_EVENTS_SECRET || '').trim()
  const checksumHeader = String(req.headers['x-event-checksum'] || '')
  const tx = req.body?.data?.transaction
  const timestamp = req.body?.timestamp
  const properties = req.body?.signature?.properties

  if (eventsSecret) {
    if (!checksumHeader || !Array.isArray(properties) || !tx) {
      return res.status(401).json({ error: 'Firma de webhook inválida.' })
    }
    const concatProps = properties
      .map((prop) => prop.split('.').reduce((acc, k) => acc?.[k], req.body?.data) ?? '')
      .join('')
    const expected = crypto
      .createHash('sha256')
      .update(`${concatProps}${timestamp}${eventsSecret}`)
      .digest('hex')
    if (!safeEqual(checksumHeader.toLowerCase(), expected.toLowerCase())) {
      return res.status(401).json({ error: 'Checksum de webhook no coincide.' })
    }
  }

  if (tx?.reference) {
    const orders = readStore('orders', [])
    const idx = orders.findIndex((o) => o.id === tx.reference)
    if (idx !== -1) {
      if (tx.status === 'APPROVED') {
        orders[idx].paymentStatus = 'PAID'
        orders[idx].status = 'PREPARING'
      } else if (tx.status === 'DECLINED' || tx.status === 'ERROR' || tx.status === 'VOIDED') {
        orders[idx].paymentStatus = 'DECLINED'
      }
      orders[idx].paymentReference = tx.id || orders[idx].paymentReference
      writeStore('orders', orders)
    }
  }

  return res.json({ received: true })
})

export default router
