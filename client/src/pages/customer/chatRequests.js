import { apiFetch } from '../../api/apiFetch.js'

const pending = new Map()

export function loadChatData(path, token) {
  const key = JSON.stringify([path, token])
  if (!pending.has(key)) {
    const request = apiFetch(path, { token, auth: Boolean(token) })
      .finally(() => pending.delete(key))
    pending.set(key, request)
  }
  return pending.get(key)
}

export function conversationPath(id) {
  return `/api/conversations/${encodeURIComponent(id)}`
}
