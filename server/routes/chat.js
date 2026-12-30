import express from 'express'
import { handleAgentMessage } from '../agent/engine.js'
import { chatRateLimit } from '../middleware/rateLimit.js'

const router = express.Router()

router.post('/chat', chatRateLimit, async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || req.ip || 'web-anon').slice(0, 80)
    const message = String(req.body?.message || '').trim()
    const result = await handleAgentMessage({
      sessionId: `web:${sessionId}`,
      message,
      channel: 'web',
    })
    return res.json(result)
  } catch (err) {
    console.error('[CHAT] Error:', err)
    return res.status(500).json({ error: 'No fue posible procesar tu mensaje en este momento.' })
  }
})

export default router
