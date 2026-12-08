// The secret that lets this browser edit its own reply. Only its hash is stored in the database.
const KEY = 'briz.rsvp.token'

export function readToken(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function getOrCreateToken(): string {
  const existing = readToken()
  if (existing) return existing
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    localStorage.setItem(KEY, token)
  } catch {
    /* private mode: the reply still saves, it just can't be edited later from this browser */
  }
  return token
}
