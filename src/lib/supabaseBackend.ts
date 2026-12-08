import type { SupabaseClient } from '@supabase/supabase-js'
import type { Backend } from './backend'
import { ClosedError, OfflineError } from './backend'
import type { EventSettings, OrganiserRow, Rsvp, RsvpPrivate, SummaryRow } from './types'
import { getOrCreateToken, readToken } from './editToken'

const RSVP_COLS = 'user_id,name,team,status,food,plus_one,plus_name,plus_food,song,photo_ok,created_at,updated_at'

function wrap(error: { message: string; code?: string } | null) {
  if (!error) return
  // 42501 = insufficient_privilege: submit_rsvp refused (deadline passed or RSVPs closed)
  if (error.code === '42501' || /row-level security/i.test(error.message)) throw new ClosedError()
  if (/fetch|network|Failed to fetch|NetworkError/i.test(error.message)) throw new OfflineError(error.message)
  throw new Error(error.message)
}

export function supabaseBackend(sb: SupabaseClient): Backend {
  return {
    kind: 'supabase',

    async loadEvent() {
      const { data, error } = await sb.from('event_settings').select('*').eq('id', 1).single()
      wrap(error)
      return data as EventSettings
    },

    async loadSummary() {
      const { data, error } = await sb.rpc('rsvp_summary')
      wrap(error)
      return (data ?? []) as SummaryRow[]
    },

    async loadMine() {
      const token = readToken()
      if (!token) return null
      const { data, error } = await sb.rpc('get_my_rsvp', { p_token: token })
      wrap(error)
      const d = data as { rsvp: Rsvp; private: RsvpPrivate | null } | null
      if (!d?.rsvp) return null
      return { userId: d.rsvp.user_id, rsvp: d.rsvp, priv: d.private ?? null }
    },

    async submit(rsvp, priv) {
      const { data, error } = await sb.rpc('submit_rsvp', { p_token: getOrCreateToken(), p_rsvp: rsvp, p_private: priv })
      wrap(error)
      const d = data as { rsvp: Rsvp; duplicate: boolean }
      return { rsvp: d.rsvp, duplicate: d.duplicate }
    },

    subscribePublic(h) {
      // Guests can't read reply rows, so there are no row events for them. Event settings still stream live;
      // counts refresh every 20 seconds and whenever the tab comes back into view.
      let alive = true
      const refresh = () =>
        sb.rpc('rsvp_summary').then(({ data, error }) => {
          if (alive && !error) h.summary((data ?? []) as SummaryRow[])
        })
      const id = window.setInterval(() => !document.hidden && refresh(), 20_000)
      const onVis = () => !document.hidden && refresh()
      document.addEventListener('visibilitychange', onVis)
      const ch = sb
        .channel('public-event')
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'event_settings' }, (payload) =>
          h.event(payload.new as EventSettings),
        )
        .subscribe((status) => h.status?.(status === 'SUBSCRIBED'))
      return () => {
        alive = false
        window.clearInterval(id)
        document.removeEventListener('visibilitychange', onVis)
        void sb.removeChannel(ch)
      }
    },

    async organiserSession() {
      const { data } = await sb.auth.getSession()
      const u = data.session?.user
      if (!u) return null
      return { email: u.email ?? null, anonymous: Boolean(u.is_anonymous) }
    },

    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb())
      return () => data.subscription.unsubscribe()
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (!error) return
      if (/invalid login credentials/i.test(error.message)) throw new Error('That email and password don’t match.')
      if (/email not confirmed/i.test(error.message)) throw new Error('This account isn’t confirmed yet. Confirm the user in Supabase → Authentication → Users.')
      if (/fetch|network/i.test(error.message)) throw new Error('Can’t reach the server. Check your connection and try again.')
      throw new Error(error.message)
    },

    async isOrganiser() {
      const { data, error } = await sb.rpc('is_organiser')
      if (error) return false
      return data === true
    },

    async signOut() {
      await sb.auth.signOut()
    },

    async loadAll() {
      const { data, error } = await sb.from('rsvps').select(`${RSVP_COLS}, rsvp_private(*)`).order('created_at')
      wrap(error)
      return (data ?? []).map((r) => {
        const p = (r as unknown as { rsvp_private: unknown }).rsvp_private
        return { ...(r as unknown as Rsvp), rsvp_private: Array.isArray(p) ? (p[0] ?? null) : (p ?? null) } as OrganiserRow
      })
    },

    subscribeOrganiser(h) {
      const ch = sb
        .channel('organiser')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rsvps' }, () => h.changed())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rsvp_private' }, () => h.changed())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'event_settings' }, (p) =>
          h.event(p.new as EventSettings),
        )
        .subscribe()
      return () => void sb.removeChannel(ch)
    },

    async deleteRsvp(userId) {
      const { error } = await sb.from('rsvps').delete().eq('user_id', userId)
      wrap(error)
    },

    async updateEvent(patch) {
      const { data, error } = await sb.from('event_settings').update(patch).eq('id', 1).select('*').single()
      if (error) throw new Error(error.message)
      return data as EventSettings
    },
  }
}
