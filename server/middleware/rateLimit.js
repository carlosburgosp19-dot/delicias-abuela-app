// In-memory rate limiters (Video 4 #5: límite de intentos)

function createBucketStore() {
  return new Map()
}

export function createRateLimiter({ windowMs, max, message, keyGenerator }) {
  const buckets = createBucketStore()

  const prune = (now) => {
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) buckets.delete(key)
    }
  }

  const limiter = (req, res, next) => {
    const now = Date.now()
    if (buckets.size > 500) prune(now)
    const key = keyGenerator ? keyGenerator(req) : (req.ip || 'unknown')
    let entry = buckets.get(key)
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs }
      buckets.set(key, entry)
    }
    entry.count += 1

    const remaining = Math.max(0, max - entry.count)
    res.setHeader('X-RateLimit-Limit', String(max))
    res.setHeader('X-RateLimit-Remaining', String(remaining))

    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      return res.status(429).json({
        error: message || 'Demasiadas solicitudes. Intenta más tarde.',
        retryAfterSeconds: retryAfter,
      })
    }
    return next()
  }

  limiter.resetKey = (key) => {
    buckets.delete(key)
  }

  return limiter
}

// Login failure tracker: locks out for 15 minutes after 5 failed attempts
const loginFailures = new Map()
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_FAILS = 5

function getLoginKey(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown'
  const email = String(req.body?.email || '').trim().toLowerCase()
  return `${ip}:${email || 'anon'}`
}

export function loginRateLimit(req, res, next) {
  const now = Date.now()
  const key = getLoginKey(req)
  const entry = loginFailures.get(key)
  if (entry && now < entry.resetAt && entry.count >= LOGIN_MAX_FAILS) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
    res.setHeader('Retry-After', String(retryAfter))
    return res.status(429).json({
      error: 'Demasiados intentos. Prueba otra vez dentro de 15 minutos.',
      retryAfterSeconds: retryAfter,
    })
  }
  if (entry && now >= entry.resetAt) {
    loginFailures.delete(key)
  }
  return next()
}

export function recordLoginFailure(req) {
  const now = Date.now()
  const key = getLoginKey(req)
  let entry = loginFailures.get(key)
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + LOGIN_WINDOW_MS }
  }
  entry.count += 1
  loginFailures.set(key, entry)
  return { count: entry.count, locked: entry.count >= LOGIN_MAX_FAILS }
}

export function resetLoginFailures(req) {
  loginFailures.delete(getLoginKey(req))
}

export function clearAllLoginFailures() {
  loginFailures.clear()
}

export const apiRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Demasiadas peticiones desde esta conexión. Intenta en un minuto.',
})

export const chatRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 25,
  message: 'Estás enviando mensajes muy rápido. Espera unos segundos e intenta de nuevo.',
})
