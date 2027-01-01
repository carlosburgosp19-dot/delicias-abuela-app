import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'

import { apiRateLimit } from './middleware/rateLimit.js'
import ordersRouter from './routes/orders.js'
import analyticsRouter from './routes/analytics.js'
import adminRouter from './routes/admin.js'
import chatRouter from './routes/chat.js'
import whatsappRouter from './routes/whatsapp.js'
import { isPrivatePath } from '../shared/seo.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../dist')

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://*.googletagmanager.com', 'https://checkout.wompi.co'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com', 'https://checkout.wompi.co', 'https://sandbox.wompi.co', 'https://production.wompi.co'],
          frameSrc: ["'self'", 'https://www.google.com', 'https://checkout.wompi.co'],
          manifestSrc: ["'self'"],
          workerSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  )

  const allowedOrigin = (process.env.APP_URL || 'http://localhost:5173').trim()
  const extraOrigins = String(process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const allowedOriginSet = new Set([allowedOrigin, ...extraOrigins])

  app.use((req, res, next) => {
    const reqHost = req.headers.host || ''
    const forwardedHost = req.headers['x-forwarded-host'] || ''
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true)
        if (
          allowedOriginSet.has(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return cb(null, true)
        }
        try {
          const originHost = new URL(origin).host
          if (originHost === reqHost || (forwardedHost && originHost === String(forwardedHost))) {
            return cb(null, true)
          }
        } catch {
          // ignore malformed origin
        }
        return cb(null, false)
      },
      credentials: true,
    })(req, res, next)
  })

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf
      },
    })
  )
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'delicias-abuela-api', time: new Date().toISOString() })
  })

  app.use('/api', apiRateLimit)
  app.use('/api', ordersRouter)
  app.use('/api', analyticsRouter)
  app.use('/api', adminRouter)
  app.use('/api', chatRouter)
  app.use('/api', whatsappRouter)

  // API 404 JSON handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint no encontrado.' })
  })

  // Serve built frontend in production (Render / Railway / VPS)
  if (fs.existsSync(distDir)) {
    app.use((req, res, next) => {
      if (isPrivatePath(req.path)) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
      next()
    })
    app.use(
      express.static(distDir, {
        extensions: ['html'],
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest') || filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache')
          }
        },
      })
    )
    app.get('/{*splat}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  return app
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const port = Number(process.env.PORT || 3001)
  const host = process.env.HOST || '0.0.0.0'
  const app = createApp()
  app.listen(port, host, () => {
    console.log(`[Delicias De la Abuela] Servidor escuchando en http://localhost:${port}`)
  })
}
