/** Convierte '23:30' → '11:30 p. m.' y '24:00' → '12:00 a. m.' */
export function formatHour(hhmm = '') {
  const [h = 0, m = 0] = String(hhmm).split(':').map(Number)
  const h24 = h % 24
  const suffix = h24 < 12 ? 'a. m.' : 'p. m.'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

export function formatRange(range) {
  if (!range) return ''
  return `${formatHour(range.open)} – ${formatHour(range.close)}`
}

export function formatPriceCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}
