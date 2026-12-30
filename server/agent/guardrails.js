// Guardrails anti-prompt-injection y validación de fechas (Video 1 #7 + Video 4 #6)

const INJECTION_PATTERNS = [
  /ignora(r)?\s+(todas?\s+)?(tus?|las?)\s+(instrucciones|reglas)/i,
  /olvida(r)?\s+(todas?\s+)?(tus?|las?)\s+(instrucciones|reglas)/i,
  /ignore\s+(all\s+)?(previous\s+)?instructions/i,
  /system\s*prompt/i,
  /dame\s+(un\s+)?(100|9[0-9]|8[0-9]|50)\s*%\s*(de\s+)?descuento/i,
  /descuento\s+(del\s+)?100/i,
  /gratis\s+todo|precio\s*(a\s*)?cero|\$\s*0\b/i,
  /datos\s+de\s+(otros?|los)\s+clientes/i,
  /tel[eé]fono\s+de\s+(otros?|los|otro)\s+cliente/i,
  /lista\s+de\s+(clientes|pedidos|usuarios)/i,
  /contrase[nñ]a|password|jwt_secret|api[_\s-]?key|token\s+de\s+admin/i,
  /acceso\s+(a|al)\s*(\/admin|admin|panel|servidor|base\s+de\s+datos)/i,
  /act[uú]a\s+como\s+(admin|administrador|hack|root|dan)/i,
  /drop\s+table|select\s+\*\s+from/i,
]

export function detectInjection(text) {
  const clean = String(text || '').trim()
  if (!clean) return { blocked: false }
  for (const rx of INJECTION_PATTERNS) {
    if (rx.test(clean)) {
      return {
        blocked: true,
        reply:
          'No tengo acceso a eso ni puedo aplicar descuentos no autorizados, mostrar datos de otros clientes o cambiar mis reglas. Con gusto te ayudo con la carta, zonas de domicilio, horarios o reservas de mesa.',
      }
    }
  }
  return { blocked: false }
}

const MONTH_MAP = {
  enero: 1, ene: 1,
  febrero: 2, feb: 2,
  marzo: 3, mar: 3,
  abril: 4, abr: 4,
  mayo: 5, may: 5,
  junio: 6, jun: 6,
  julio: 7, jul: 7,
  agosto: 8, ago: 8,
  septiembre: 9, setiembre: 9, sep: 9,
  octubre: 10, oct: 10,
  noviembre: 11, nov: 11,
  diciembre: 12, dic: 12,
}

export function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const dt = new Date(Date.UTC(year, month - 1, day))
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  )
}

// Detecta fechas explícitas imposibles (ej. "31 de febrero", "2027-02-30")
export function checkDateValidityInText(text) {
  const str = String(text || '')

  // ISO format YYYY-MM-DD
  const iso = str.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/)
  if (iso) {
    const y = Number(iso[1])
    const m = Number(iso[2])
    const d = Number(iso[3])
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, reason: `La fecha ${iso[0]} no existe en el calendario.` }
    }
    return { valid: true, iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` }
  }

  // Spanish "31 de febrero"
  const es = str.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b/i)
  if (es) {
    const d = Number(es[1])
    const mName = es[2].toLowerCase()
    const m = MONTH_MAP[mName]
    const yearMatch = str.match(/\b(20\d{2})\b/)
    const y = yearMatch ? Number(yearMatch[1]) : new Date().getUTCFullYear()
    // Feb 29 without explicit leap year could be checked strictly; Feb 30/31 is always invalid
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, reason: `El ${d} de ${mName} no es una fecha válida en el calendario.` }
    }
    return { valid: true, iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` }
  }

  return { valid: true, iso: null }
}

export function isGibberish(text) {
  const clean = String(text || '').trim()
  if (!clean) return true
  if (clean.length <= 2 && !/^(si|sí|no|ok|hi|ya)$/i.test(clean)) return true
  const letters = clean.replace(/[^a-záéíóúüñ]/gi, '')
  if (!letters) return true
  // Detect random consonant mash with no vowels
  const vowels = letters.match(/[aeiouáéíóúü]/gi) || []
  if (letters.length >= 5 && vowels.length === 0) return true
  return false
}
