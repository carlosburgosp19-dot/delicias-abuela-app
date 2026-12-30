import { detectInjection } from './guardrails.js'
import { getSessionHistory, appendSessionHistory } from './memory.js'
import { generateAgentReply } from './llm.js'

export async function handleAgentMessage({ sessionId, message, channel = 'web' }) {
  const cleanMessage = String(message || '').trim().slice(0, 600)
  if (!cleanMessage) {
    return {
      reply: 'Escribe tu pregunta para ayudarte con la carta, domicilios o reservas.',
      blocked: false,
      provider: 'local',
      channel,
    }
  }

  // 1) Guardrails anti-prompt-injection (Video 4 #6)
  const injection = detectInjection(cleanMessage)
  if (injection.blocked) {
    appendSessionHistory(sessionId, cleanMessage, injection.reply)
    return { reply: injection.reply, blocked: true, provider: 'guardrail', channel }
  }

  // 2) Load conversation memory (Video 1 #4)
  const history = getSessionHistory(sessionId)

  // 3) Generate reply with business data + tools (Video 1 #3, #5, #6)
  const { reply, provider } = await generateAgentReply({ history, message: cleanMessage })

  // 4) Persist memory
  appendSessionHistory(sessionId, cleanMessage, reply)

  return { reply, blocked: false, provider, channel }
}
