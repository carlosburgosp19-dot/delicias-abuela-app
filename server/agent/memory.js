import { readStore, writeStore } from '../services/store.js'

const MAX_MESSAGES_PER_SESSION = 12

export function getSessionHistory(sessionId) {
  const key = String(sessionId || 'anon').slice(0, 80)
  const store = readStore('memory', {})
  const list = store[key]
  return Array.isArray(list) ? list.slice(-MAX_MESSAGES_PER_SESSION) : []
}

export function appendSessionHistory(sessionId, userMessage, assistantMessage) {
  const key = String(sessionId || 'anon').slice(0, 80)
  const store = readStore('memory', {})
  const current = Array.isArray(store[key]) ? store[key] : []
  const now = new Date().toISOString()
  current.push({ role: 'user', content: String(userMessage).slice(0, 500), at: now })
  current.push({ role: 'assistant', content: String(assistantMessage).slice(0, 1000), at: now })
  store[key] = current.slice(-MAX_MESSAGES_PER_SESSION)

  // Keep memory store bounded to latest 100 sessions
  const keys = Object.keys(store)
  if (keys.length > 100) {
    delete store[keys[0]]
  }
  writeStore('memory', store)
  return store[key]
}
