// In-browser stand-in for Supabase, enabled with VITE_DEMO=true.
// For local testing only: data lives in localStorage and syncs between tabs.
// It mirrors the database rules (check constraints, deadline, organiser allowlist).
import type { Backend, Change } from './backend'
import { ClosedError } from './backend'
import type { EventSettings, OrganiserRow, Rsvp, RsvpPrivate } from './types'
import { DEFAULT_EVENT } from './types'
import { now, rsvpOpen } from './time'

const K = { event: 'demo.event', rsvps: 'demo.rsvps', priv: 'demo.private', user: 'demo.user', org: 'demo.organiser' }
const ORGANISERS = ['organiser@your-company.com', 'organiser@example.com']

const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v))
const uuid = () => crypto.randomUUID()
const iso = () => new Date().toISOString()
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('briz-demo') : null
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms))

function seed() {
  if (localStorage.getItem(K.rsvps)) return
  const t = Date.now()
  const mk = (i: number, r: Partial<Rsvp>): Rsvp => ({
    user_id: uuid(), name: '', team: null, status: 'yes', food: 'veg', plus_one: false, plus_name: null, plus_food: null,
    song: null, photo_ok: true, created_at: new Date(t - i * 3600e3).toISOString(), updated_at: new Date(t - i * 3600e3).toISOString(), ...r,
  })
  const rows = [
    mk(9, { name: 'Aarati Shrestha', team: 'Design', food: 'veg', song: 'Resham Firiri' }),
    mk(8, { name: 'सुमन गुरुङ', team: 'Engineering', food: 'nonveg', plus_one: true, plus_name: 'Pema', plus_food: 'vegan' }),
    mk(7, { name: 'Rohan Karki', team: 'Sales', status: 'maybe', food: 'nonveg', song: 'Last Christmas – Wham!' }),
    mk(6, { name: 'Nisha Tamang', team: 'Ops', status: 'no', food: null }),
  ]
  write(K.rsvps, rows)
  write(K.priv, {
    [rows[0].user_id]: { user_id: rows[0].user_id, spend_range: '500-1000', note: 'No peanuts please', updated_at: rows[0].updated_at },
    [rows[1].user_id]: { user_id: rows[1].user_id, spend_range: '1000-1500', note: null, updated_at: rows[1].updated_at },
    [rows[2].user_id]: { user_id: rows[2].user_id, spend_range: '1500-2000', note: null, updated_at: rows[2].updated_at },
  })
}

const getEvent = () => ({ ...DEFAULT_EVENT, ...read<Partial<EventSettings>>(K.event, {}) })
const getRows = () => read<Rsvp[]>(K.rsvps, [])
const getPriv = () => read<Record<string, RsvpPrivate>>(K.priv, {})

type Msg = { kind: 'rsvp'; change: Change<Rsvp> } | { kind: 'event'; event: EventSettings } | { kind: 'private' }
const listeners = new Set<(m: Msg) => void>()
const emit = (m: Msg) => {
  listeners.forEach((l) => l(m))
  bc?.postMessage(m)
}
bc?.addEventListener('message', (e) => listeners.forEach((l) => l(e.data as Msg)))

function validate(r: Omit<Rsvp, 'user_id' | 'created_at' | 'updated_at'>) {
  const n = r.name.trim().length
  if (n < 1 || n > 60) throw new Error('name check failed')
  if (r.status !== 'no' && !r.food) throw new Error('food required')
  if (r.plus_one && (r.status === 'no' || !r.plus_food)) throw new Error('plus-one check failed')
}

export function demoBackend(): Backend {
  seed()
  return {
    kind: 'demo',
    async loadEvent() {
      await delay(150)
      return getEvent()
    },
    async loadSummary() {
      await delay(200)
      return getRows().map(({ status, plus_one, food, plus_food }) => ({ status, plus_one, food, plus_food }))
    },
    async loadMine() {
      const userId = read<string | null>(K.user, null)
      if (!userId) return null
      return { userId, rsvp: getRows().find((r) => r.user_id === userId) ?? null, priv: getPriv()[userId] ?? null }
    },
    async submit(input, priv) {
      await delay(600)
      if (!rsvpOpen(getEvent(), now())) throw new ClosedError()
      validate(input)
      let userId = read<string | null>(K.user, null)
      if (!userId) {
        userId = uuid()
        write(K.user, userId)
      }
      const rows = getRows()
      const existing = rows.find((r) => r.user_id === userId)
      const row: Rsvp = { ...input, user_id: userId, created_at: existing?.created_at ?? iso(), updated_at: iso() }
      write(K.rsvps, existing ? rows.map((r) => (r.user_id === userId ? row : r)) : [...rows, row])
      write(K.priv, { ...getPriv(), [userId]: { user_id: userId, ...priv, updated_at: iso() } })
      emit({ kind: 'rsvp', change: { type: 'upsert', row } })
      emit({ kind: 'private' })
      const norm = (x: string) => x.trim().toLowerCase()
      return { rsvp: row, duplicate: rows.some((r) => r.user_id !== userId && norm(r.name) === norm(row.name)) }
    },
    subscribePublic(h) {
      const l = (m: Msg) => {
        if (m.kind === 'rsvp') h.summary(getRows().map(({ status, plus_one, food, plus_food }) => ({ status, plus_one, food, plus_food })))
        if (m.kind === 'event') h.event(m.event)
      }
      listeners.add(l)
      h.status?.(true)
      return () => void listeners.delete(l)
    },
    async organiserSession() {
      const email = read<string | null>(K.org, null)
      return email ? { email, anonymous: false } : null
    },
    onAuthChange(cb) {
      const l = (e: StorageEvent) => e.key === K.org && cb()
      window.addEventListener('storage', l)
      return () => window.removeEventListener('storage', l)
    },
    async signIn(email, password) {
      await delay(400)
      // Demo only: any listed organiser email with the password "demo".
      if (password !== 'demo') throw new Error('That email and password don’t match.')
      write(K.org, email.trim())
      setTimeout(() => location.reload(), 50)
    },
    async isOrganiser() {
      const email = read<string | null>(K.org, null)
      return !!email && ORGANISERS.includes(email.toLowerCase())
    },
    async signOut() {
      localStorage.removeItem(K.org)
    },
    async loadAll() {
      await delay(200)
      if (!(await this.isOrganiser())) return []
      const p = getPriv()
      return getRows().map((r): OrganiserRow => ({ ...r, rsvp_private: p[r.user_id] ?? null }))
    },
    subscribeOrganiser(h) {
      const l = (m: Msg) => {
        if (m.kind === 'event') h.event(m.event)
        else h.changed()
      }
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    async deleteRsvp(userId) {
      if (!(await this.isOrganiser())) throw new Error('Not allowed')
      write(K.rsvps, getRows().filter((r) => r.user_id !== userId))
      const p = getPriv()
      delete p[userId]
      write(K.priv, p)
      emit({ kind: 'rsvp', change: { type: 'delete', key: userId } })
    },
    async updateEvent(patch) {
      if (!(await this.isOrganiser())) throw new Error('Not allowed')
      for (const k of ['venue_map_url', 'photos_url'] as const) {
        const v = patch[k]
        if (v && !v.startsWith('https://')) throw new Error(`${k} must start with https://`)
      }
      const ev = { ...getEvent(), ...patch, updated_at: iso() }
      write(K.event, ev)
      emit({ kind: 'event', event: ev })
      return ev
    },
  }
}
