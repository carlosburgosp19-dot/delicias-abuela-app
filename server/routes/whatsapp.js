import crypto from 'node:crypto'
import express from 'express'
import { handleAgentMessage } from '../agent/engine.js'
import { safeEqual } from '../middleware/auth.js'

const router = express.Router()

// GET /api/whatsapp/webhook — verificación de Meta for Developers (Video 1 #2)
router.get('/whatsapp/webhook', (req, res) => {
  const mode = req.query['hub.mode']
  const token = String(req.query['hub.verify_token'] || '')
  const challenge = req.query['hub.challenge']
  const expected = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim()

  if (mode === 'subscribe' && expected && safeEqual(token, expected)) {
    return res.status(200).send(String(challenge || ''))
  }
  return res.status(403).json({ error: 'Token de verificación inválido.' })
})

async function sendWhatsAppReply(to, bodyText) {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim()
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
  if (!accessToken || !phoneId) return false

  try {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: bodyText.slice(0, 4000) },
      }),
    })
    return resp.ok
  } catch {
    return false
  }
}

// POST /api/whatsapp/webhook — mensajes entrantes de Meta WhatsApp Cloud API
router.post('/whatsapp/webhook', async (req, res) => {
  const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim()
  if (appSecret) {
    const signature = String(req.headers['x-hub-signature-256'] || '')
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}))
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')
    if (!safeEqual(signature, expected)) {
      return res.status(401).json({ error: 'Firma de Meta inválida.' })
    }
  }

  try {
    const entry = req.body?.entry?.[0]
    const change = entry?.changes?.[0]?.value
    const msg = change?.messages?.[0]
    if (!msg || msg.type !== 'text') {
      return res.status(200).json({ ok: true, ignored: true })
    }

    const from = String(msg.from || '').replace(/\D/g, '')
    const text = String(msg.text?.body || '').trim()
    const result = await handleAgentMessage({
      sessionId: `wa:${from}`,
      message: text,
      channel: 'whatsapp',
    })

    await sendWhatsAppReply(from, result.reply)
    return res.status(200).json({ ok: true, reply: result.reply })
  } catch (err) {
    console.error('[WHATSAPP] Error:', err)
    return res.status(200).json({ ok: false })
  }
})

export default router
