import crypto from 'node:crypto'
import { business } from '../../shared/business.js'
import { zones } from '../../shared/zones.js'
import { getMergedMenu } from '../routes/orders.js'
import { readStore, writeStore } from '../services/store.js'
import { isValidCalendarDate } from './guardrails.js'

const STANDARD_SLOTS = ['12:00', '13:30', '15:00', '18:00', '19:00', '20:00', '21:00', '22:00']

function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function getMenuInfo(query = '') {
  const q = String(query || '').trim().toLowerCase()
  const menu = getMergedMenu()
  const matches = q
    ? menu.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
    : menu
  const list = (matches.length > 0 ? matches : menu).map((m) => ({
    id: m.id,
    name: m.name,
    price: formatCOP(m.price),
    priceCOP: m.price,
    category: m.category,
    available: m.available !== false,
    description: m.description,
  }))
  return { count: list.length, items: list }
}

export function getDeliveryZones(query = '') {
  const q = String(query || '').trim().toLowerCase()
  const matches = q
    ? zones.filter(
        (z) =>
          z.name.toLowerCase().includes(q) ||
          z.neighborhoods.toLowerCase().includes(q) ||
          z.postalCode.includes(q)
      )
    : zones
  return {
    zones: (matches.length > 0 ? matches : zones).map((z) => ({
      ...z,
      feeFormatted: formatCOP(z.fee),
    })),
  }
}

export async function checkBookingSlots(date) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return { error: 'Formato de fecha inválido. Usa AAAA-MM-DD.' }
  const [, y, m, d] = match.map(Number)
  if (!isValidCalendarDate(y, m, d)) {
    return { error: `La fecha ${date} no existe en el calendario.` }
  }

  // Try Cal.com v2 when configured
  const apiKey = (process.env.CALCOM_API_KEY || '').trim()
  const eventTypeId = (process.env.CALCOM_EVENT_TYPE_ID || '').trim()
  if (apiKey && eventTypeId) {
    try {
      const url = `https://api.cal.com/v2/slots?eventTypeId=${encodeURIComponent(eventTypeId)}&start=${date}T00:00:00Z&end=${date}T23:59:59Z`
      const resp = await fetch(url, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'cal-api-version': '2024-09-04',
        },
      })
      if (resp.ok) {
        const data = await resp.json()
        const rawSlots = data?.data?.[date] || []
        const slots = rawSlots.map((s) => String(s.start || '').slice(11, 16)).filter(Boolean)
        return { provider: 'cal.com', date, slots }
      }
    } catch {
      // Fallback safely to local agenda
    }
  }

  const bookings = readStore('bookings', [])
  const taken = new Set(bookings.filter((b) => b.date === date && b.status !== 'CANCELLED').map((b) => b.time))
  const slots = STANDARD_SLOTS.filter((t) => !taken.has(t))
  return { provider: 'local', date, slots }
}

export async function createBooking({ date, time, guests = 2, name, phone = '' }) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return { ok: false, error: 'Fecha inválida. Indica una fecha real (ej. 2027-05-15).' }
  const [, y, m, d] = match.map(Number)
  if (!isValidCalendarDate(y, m, d)) {
    return { ok: false, error: `La fecha ${date} no existe en el calendario.` }
  }

  const timeClean = String(time || '').trim()
  if (!/^\d{2}:\d{2}$/.test(timeClean)) {
    return { ok: false, error: 'Hora inválida. Usa formato HH:MM (ej. 19:00).' }
  }
  const [hh] = timeClean.split(':').map(Number)
  if (hh < 10 || hh >= 23) {
    return {
      ok: false,
      error: `Nuestro horario de reservas es entre 10:00 y 22:30 (L–V hasta ${business.hours.weekdays.close}, S–D hasta ${business.hours.weekend.close}).`,
    }
  }

  const guestsNum = Number(guests)
  if (!Number.isInteger(guestsNum) || guestsNum < 1 || guestsNum > 20) {
    return { ok: false, error: 'El número de personas debe estar entre 1 y 20.' }
  }

  const guestName = String(name || '').trim().slice(0, 60)
  if (!guestName || guestName.length < 2) {
    return { ok: false, error: 'Necesito tu nombre para confirmar la reserva.' }
  }

  const guestPhone = String(phone || '').replace(/[^\d+\s-]/g, '').slice(0, 20)

  const bookings = readStore('bookings', [])
  const alreadyBooked = bookings.find(
    (b) => b.date === date && b.time === timeClean && b.status !== 'CANCELLED'
  )
  if (alreadyBooked) {
    return { ok: false, error: `El horario ${timeClean} del ${date} ya está reservado. Elige otra hora.` }
  }

  // Optional Cal.com v2 booking creation
  const apiKey = (process.env.CALCOM_API_KEY || '').trim()
  const eventTypeId = (process.env.CALCOM_EVENT_TYPE_ID || '').trim()
  let externalId = null
  let provider = 'local'

  if (apiKey && eventTypeId) {
    try {
      const resp = await fetch('https://api.cal.com/v2/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'cal-api-version': '2024-09-04',
        },
        body: JSON.stringify({
          start: `${date}T${timeClean}:00-05:00`,
          eventTypeId: Number(eventTypeId),
          attendee: {
            name: guestName,
            email: business.legal.contactEmail,
            timeZone: 'America/Bogota',
            language: 'es',
          },
          metadata: { guests: guestsNum, phone: guestPhone },
        }),
      })
      if (resp.ok) {
        const data = await resp.json()
        externalId = data?.data?.uid || null
        provider = 'cal.com'
      }
    } catch {
      // Fallback to local store
    }
  }

  const booking = {
    id: `RES-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    externalId,
    provider,
    date,
    time: timeClean,
    guests: guestsNum,
    name: guestName,
    phone: guestPhone,
    status: 'CONFIRMED',
    createdAt: new Date().toISOString(),
  }

  bookings.unshift(booking)
  writeStore('bookings', bookings.slice(0, 300))

  return { ok: true, booking }
}
