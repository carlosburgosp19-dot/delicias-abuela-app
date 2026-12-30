import { useState, useEffect } from 'react'

const DAY_MAP = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 }

function getBogotaNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  )
  const day = DAY_MAP[parts.weekday] ?? 0
  const hour = parseInt(parts.hour, 10) % 24
  const minute = parseInt(parts.minute, 10)
  return { day, minutes: hour * 60 + minute }
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

const cfgForDay = (hours, day) => (day >= 1 && day <= 5 ? hours.weekdays : hours.weekend)

function computeOpen(hours) {
  const { day, minutes } = getBogotaNow()
  const cfg = cfgForDay(hours, day)
  const open = toMinutes(cfg.open)
  const close = toMinutes(cfg.close)

  let openNow =
    close > open ? minutes >= open && minutes < close : minutes >= open || minutes < close

  if (!openNow) {
    const prev = cfgForDay(hours, (day + 6) % 7)
    const pOpen = toMinutes(prev.open)
    const pClose = toMinutes(prev.close)
    if (pClose < pOpen && minutes < pClose) openNow = true
  }

  return { openNow, cfg }
}

export function useBusinessHours(hours) {
  const [state, setState] = useState(() => computeOpen(hours))

  useEffect(() => {
    const update = () => setState(computeOpen(hours))
    update()
    const timer = setInterval(update, 60000)
    return () => clearInterval(timer)
  }, [hours])

  return {
    isOpen: state.openNow,
    status: state.openNow ? 'Abierto ahora' : 'Cerrado',
    open: state.cfg.open,
    close: state.cfg.close,
  }
}
