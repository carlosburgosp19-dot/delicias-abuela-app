import crypto from 'node:crypto'
import { readStore } from '../services/store.js'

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

export function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(plain || ''), salt, 32).toString('hex')
  return `scrypt:${salt}:${hash}`
}

export function verifyStoredPassword(plain, stored) {
  if (!stored || typeof stored !== 'string') return false
  const parts = stored.split(':')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, expectedHex] = parts
  try {
    const expected = Buffer.from(expectedHex, 'hex')
    const candidate = crypto.scryptSync(String(plain || ''), salt, 32)
    if (expected.length !== candidate.length) return false
    return crypto.timingSafeEqual(candidate, expected)
  } catch {
    return false
  }
}

export function verifyAdminCredentials(email, password) {
  const expectedEmail = getAdminEmail()
  const emailOk = safeEqual(String(email || '').trim().toLowerCase(), expectedEmail)
  const { salt, hash: expectedHash } = getAdminPasswordHash()
  const candidateHash = crypto.scryptSync(String(password || ''), salt, 32)
  const passwordOk = crypto.timingSafeEqual(candidateHash, expectedHash)
  return emailOk && passwordOk
}

// Authenticates either root env admin or a user stored in users.json ('admin' or 'mesero')
export function authenticateStaff(email, password) {
  const normEmail = String(email || '').trim().toLowerCase()
  if (verifyAdminCredentials(normEmail, password)) {
    return {
      id: 'root-admin',
      name: 'Administrador principal',
      email: getAdminEmail(),
      role: 'admin',
      isRoot: true,
    }
  }

  const users = readStore('users', [])
  const user = users.find((u) => String(u.email || '').trim().toLowerCase() === normEmail)
  if (!user || user.active === false) return null
  if (!verifyStoredPassword(password, user.passwordHash)) return null
  if (user.role !== 'admin' && user.role !== 'mesero') return null

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isRoot: false,
  }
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

function extractToken(req) {
  const cookieToken = req.cookies?.[SESSION_COOKIE]
  const authHeader = req.headers.authorization
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  return cookieToken || bearerToken || null
}

// Validates both 'admin' and 'mesero' sessions; revokes deleted/deactivated staff immediately
export function readStaffSession(req) {
  const token = extractToken(req)
  if (!token) return null
  const payload = verifyJwt(token)
  if (!payload || (payload.role !== 'admin' && payload.role !== 'mesero')) return null

  if (payload.sub && payload.sub !== 'root-admin') {
    const users = readStore('users', [])
    const current = users.find((u) => u.id === payload.sub)
    if (!current || current.active === false) return null
    return {
      ...payload,
      name: current.name,
      email: current.email,
      role: current.role,
    }
  }

  return payload
}

export function readAdminSession(req) {
  const session = readStaffSession(req)
  if (!session || session.role !== 'admin') return null
  return session
}

export function requireStaff(req, res, next) {
  const session = readStaffSession(req)
  if (!session) {
    return res.status(401).json({ error: 'Inicia sesión para continuar.' })
  }
  req.user = session
  if (session.role === 'admin') req.admin = session
  return next()
}

// Video 4 #1: el servidor SIEMPRE comprueba quién entra a secciones de administración
export function requireAdmin(req, res, next) {
  const token = extractToken(req)
  if (!token) {
    return res.status(401).json({ error: 'No tienes permiso para entrar. Inicia sesión como administrador.' })
  }
  const session = readStaffSession(req)
  if (!session) {
    return res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión de nuevo.' })
  }
  if (session.role !== 'admin') {
    return res.status(403).json({ error: 'Solo el administrador tiene permiso para esta sección.' })
  }
  req.user = session
  req.admin = session
  return next()
}
