import crypto from 'node:crypto'

export const SESSION_COOKIE = 'abuela_admin_session'

// Generate ephemeral dev secrets if env vars aren't configured — never hardcode secrets!
let ephemeralJwtSecret = null
let ephemeralAdminPassword = null

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim()
  }
  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex')
    if (process.env.NODE_ENV === 'production') {
      console.warn('[AUTH] ADVERTENCIA: Configura JWT_SECRET en .env para sesiones persistentes en producción.')
    }
  }
  return ephemeralJwtSecret
}

export function getAdminEmail() {
  return (process.env.ADMIN_EMAIL || 'admin@deliciasdelaabuela.co').trim().toLowerCase()
}

function getAdminPasswordHash() {
  const configured = process.env.ADMIN_PASSWORD
  let plain = configured
  if (!plain || !plain.trim()) {
    if (!ephemeralAdminPassword) {
      ephemeralAdminPassword = crypto.randomBytes(12).toString('base64url')
      console.warn(`[AUTH] ADMIN_PASSWORD no configurado en .env. Contraseña temporal de esta sesión: ${ephemeralAdminPassword}`)
    }
    plain = ephemeralAdminPassword
  }
  const salt = 'abuela_scrypt_v1_' + crypto.createHash('sha256').update(getJwtSecret()).digest('hex').slice(0, 16)
  return { salt, hash: crypto.scryptSync(plain, salt, 32) }
}

export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''))
  const bufB = Buffer.from(String(b || ''))
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function verifyAdminCredentials(email, password) {
  const expectedEmail = getAdminEmail()
  const emailOk = safeEqual(String(email || '').trim().toLowerCase(), expectedEmail)
  const { salt, hash: expectedHash } = getAdminPasswordHash()
  const candidateHash = crypto.scryptSync(String(password || ''), salt, 32)
  const passwordOk = crypto.timingSafeEqual(candidateHash, expectedHash)
  return emailOk && passwordOk
}

function base64url(input) {
  return Buffer.from(input).toString('base64url')
}

export function signJwt(payload, expiresInSeconds = 8 * 60 * 60) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const now = Math.floor(Date.now() / 1000)
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }))
  const data = `${header}.${body}`
  const sig = crypto.createHmac('sha256', getJwtSecret()).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifyJwt(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, body, sig] = parts
  const data = `${header}.${body}`
  const expectedSig = crypto.createHmac('sha256', getJwtSecret()).update(data).digest('base64url')
  if (!safeEqual(sig, expectedSig)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    const now = Math.floor(Date.now() / 1000)
    if (!payload.exp || now >= payload.exp) return null
    return payload
  } catch {
    return null
  }
}

export function readAdminSession(req) {
  const cookieToken = req.cookies?.[SESSION_COOKIE]
  const authHeader = req.headers.authorization
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  const token = cookieToken || bearerToken
  if (!token) return null
  const payload = verifyJwt(token)
  if (!payload || payload.role !== 'admin') return null
  return payload
}

// Video 4 #1: el servidor SIEMPRE comprueba quién entra a /admin
export function requireAdmin(req, res, next) {
  const cookieToken = req.cookies?.[SESSION_COOKIE]
  const authHeader = req.headers.authorization
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  const token = cookieToken || bearerToken

  if (!token) {
    return res.status(401).json({ error: 'No tienes permiso para entrar. Inicia sesión como administrador.' })
  }
  const payload = verifyJwt(token)
  if (!payload) {
    return res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión de nuevo.' })
  }
  if (payload.role !== 'admin') {
    return res.status(403).json({ error: 'No tienes permiso para entrar.' })
  }
  req.admin = payload
  return next()
}
