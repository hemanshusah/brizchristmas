import type { EventSettings, OrganiserRow, PrivateInput, Rsvp, RsvpInput, RsvpPrivate, SummaryRow } from './types'

export type Change<T> = { type: 'upsert'; row: T } | { type: 'delete'; key: string }

export interface Mine {
  userId: string
  rsvp: Rsvp | null
  priv: RsvpPrivate | null
}

export interface OrganiserSession {
  email: string | null
  anonymous: boolean
}

/** Everything the UI needs from the data layer. Implemented by Supabase, or by an in-browser demo store. */
export interface Backend {
  kind: 'supabase' | 'demo'
  loadEvent(): Promise<EventSettings>
  /** Counts only (status, plus-one, food per reply). Names never reach the public page. */
  loadSummary(): Promise<SummaryRow[]>
  /** This browser's own reply, found by the edit token it keeps. */
  loadMine(): Promise<Mine | null>
  /** Create or update this browser's reply. `duplicate`: another reply has the same name. */
  submit(rsvp: RsvpInput, priv: PrivateInput): Promise<{ rsvp: Rsvp; duplicate: boolean }>
  /** Live updates for the public page: refreshed counts and event settings. */
  subscribePublic(h: { summary: (rows: SummaryRow[]) => void; event: (e: EventSettings) => void; status?: (ok: boolean) => void }): () => void

  // Organiser
  organiserSession(): Promise<OrganiserSession | null>
  onAuthChange(cb: () => void): () => void
  /** Organiser sign-in with email and password. Throws a readable message on failure. */
  signIn(email: string, password: string): Promise<void>
  isOrganiser(): Promise<boolean>
  signOut(): Promise<void>
  loadAll(): Promise<OrganiserRow[]>
  subscribeOrganiser(h: { changed: () => void; event: (e: EventSettings) => void }): () => void
  deleteRsvp(userId: string): Promise<void>
  updateEvent(patch: Partial<EventSettings>): Promise<EventSettings>
}

export class ClosedError extends Error {
  constructor() {
    super('RSVPs are closed')
  }
}
export class OfflineError extends Error {}
