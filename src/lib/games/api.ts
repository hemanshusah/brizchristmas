import type { SupabaseClient } from '@supabase/supabase-js'
import type { Game, GameResult, GameSettings, GameTeam, Player, RoundLine, TeamMember } from './logic'

/* ── Public shapes (from games_public / games_me) ─────────────────────────── */

export interface PublicTeam { index: number; label: string; members: string[] }
export interface BoardEntry { rank: number; name: string; points: number; tied: boolean; left_early: boolean }
export interface PodiumPlace { place: number; points: number; names: string[] }

export interface PublicState {
  now: string
  version: number
  visible: boolean
  /** final rounds in auto mode: the board shows the scores from before them (migration 0007) */
  paused?: boolean
  paused_rounds?: number
  display_mode: 'leaderboard' | 'halftime'
  rounds_left: number
  rounds_total: number
  hide_when_rounds_left: number
  current: { id: number; name: string; status: 'upcoming' | 'live'; scored: boolean; format: string | null; number: number } | null
  teams: PublicTeam[]
  teams_shown_at: string | null
  /** null while scores are hidden (or in half-time mode) */
  board: BoardEntry[] | null
  /** half-time mode: the top five names, no points */
  top5: string[] | null
  reveal: { started_at: string; stage: 0 | 1 | 2 | 3 | 4; podium: PodiumPlace[] } | null
}

export interface MyState {
  player: { name: string; present: boolean; left_early: boolean }
  task: { no: number | null; text: string | null; done: boolean; filmed: boolean }
  team: { index: number; label: string; mates: string[] } | null
  /** null while scores are hidden */
  score: {
    points: number; rank: number; of: number; tied: boolean; above_rank: number | null; above_points: number | null
    /** what they earned in each finished round, in playing order (added in migration 0006) */
    rounds?: RoundLine[]; task_points?: number; paused?: boolean
  } | null
  public: PublicState
}

export interface RosterEntry { id: string; name: string; claimed: boolean; locked?: boolean }
export type ClaimResult = { token: string } | { error: 'wrong_code' | 'locked' | 'taken' | 'unknown'; tries_left?: number }

export interface HiddenTask { task_no: number; text: string }
export interface AuditEntry { id: number; at: string; txid: number; organiser_email: string | null; action: string; undone: boolean }

export interface AdminData {
  settings: GameSettings
  players: Player[]
  games: Game[]
  teams: GameTeam[]
  members: TeamMember[]
  results: GameResult[]
  tasks: HiddenTask[]
  lastAction: AuditEntry | null
}

const check = <T,>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

/* ── Public ──────────────────────────────────────────────────────────────── */

export const loadPublic = async (sb: SupabaseClient) => check(await sb.rpc('games_public')) as PublicState
export const loadMe = async (sb: SupabaseClient, token: string) => check(await sb.rpc('games_me', { p_token: token })) as MyState | null
export const loadRoster = async (sb: SupabaseClient) => check(await sb.rpc('games_roster')) as RosterEntry[]
export const claim = async (sb: SupabaseClient, id: string, code: string) =>
  check(await sb.rpc('games_claim', { p_player_id: id, p_code: code })) as ClaimResult

/** The player's own Christmas card (RSVP'd guests only), or null. */
export interface MyWelcome { name: string; message: string | null; photo: string | null; updated_at: string }
export const loadMyWelcome = async (sb: SupabaseClient, token: string) =>
  check(await sb.rpc('games_my_welcome', { p_token: token })) as MyWelcome | null

/* ── Christmas cards (organisers) ────────────────────────────────────────── */

export interface WelcomeRow { rsvp_user_id: string; message: string | null; photo: string | null; updated_at: string }
export interface CardPerson { user_id: string; name: string; status: string; card: WelcomeRow | null }

/** Everyone who filled the RSVP (and isn't a "no"), with their card if one is saved. */
export async function loadCards(sb: SupabaseClient): Promise<CardPerson[]> {
  const [rsvps, cards] = await Promise.all([
    sb.from('rsvps').select('user_id, name, status').neq('status', 'no').order('name'),
    sb.from('games_welcome').select('*'),
  ])
  const byId = new Map((check(cards) as WelcomeRow[]).map((c) => [c.rsvp_user_id, c]))
  return (check(rsvps) as Omit<CardPerson, 'card'>[]).map((r) => ({ ...r, card: byId.get(r.user_id) ?? null }))
}
export async function saveCard(sb: SupabaseClient, rsvpUserId: string, patch: { message?: string | null; photo?: string | null }) {
  const { error } = await sb.from('games_welcome').upsert({ rsvp_user_id: rsvpUserId, ...patch }, { onConflict: 'rsvp_user_id' })
  if (error) throw new Error(error.message)
}
export async function deleteCard(sb: SupabaseClient, rsvpUserId: string) {
  const { error } = await sb.from('games_welcome').delete().eq('rsvp_user_id', rsvpUserId)
  if (error) throw new Error(error.message)
}

/* ── Organisers ──────────────────────────────────────────────────────────── */

export async function loadAdmin(sb: SupabaseClient): Promise<AdminData> {
  const [settings, players, games, teams, members, results, tasks, audit] = await Promise.all([
    sb.from('game_settings').select('*').eq('id', 1).single(),
    sb.from('players').select('*').order('name'),
    sb.from('games').select('*').order('sort_order'),
    sb.from('game_teams').select('*'),
    sb.from('team_members').select('*'),
    sb.from('game_results').select('*'),
    sb.from('hidden_tasks').select('*').order('task_no'),
    sb.from('audit_log').select('id, at, txid, organiser_email, action, undone').eq('undone', false).order('id', { ascending: false }).limit(1),
  ])
  return {
    settings: check(settings) as GameSettings,
    players: check(players) as Player[],
    games: check(games) as Game[],
    teams: check(teams) as GameTeam[],
    members: check(members) as TeamMember[],
    results: check(results) as GameResult[],
    tasks: check(tasks) as HiddenTask[],
    lastAction: ((check(audit) as AuditEntry[])[0] ?? null),
  }
}

export function adminApi(sb: SupabaseClient) {
  const rpc = async <T,>(fn: string, args?: Record<string, unknown>) => check(await sb.rpc(fn, args)) as T
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await q
    if (error) throw new Error(error.message)
  }
  return {
    updateSettings: (patch: Partial<GameSettings>) => run(sb.from('game_settings').update(patch).eq('id', 1)),
    /** Returns the new player's 4-digit code (the database picks it). */
    addPlayer: async (name: string, present: boolean, task_no: number | null = null) =>
      (check(await sb.from('players').insert({ name: name.trim(), present, task_no }).select('code').single()) as { code: string }).code,
    updatePlayer: (id: string, patch: Partial<Player>) => run(sb.from('players').update(patch).eq('id', id)),
    deletePlayer: (id: string) => run(sb.from('players').delete().eq('id', id)),
    updateGame: (id: number, patch: Partial<Game>) => run(sb.from('games').update(patch).eq('id', id)),
    addGame: (g: Pick<Game, 'name' | 'scored' | 'format' | 'planned_minutes' | 'skip_priority' | 'sort_order'>) => run(sb.from('games').insert(g)),
    deleteGame: (id: number) => run(sb.from('games').delete().eq('id', id)),
    updateTask: (task_no: number, text: string) => run(sb.from('hidden_tasks').update({ text }).eq('task_no', task_no)),
    reorder: (ids: number[]) => rpc<void>('games_reorder', { p_ids: ids }),
    importRsvps: () => rpc<number>('games_import_rsvps'),
    assignTasks: () => rpc<number>('games_assign_tasks'),
    setTeams: (gameId: number, teams: string[][], alsoNext = false) =>
      rpc<void>('games_set_teams', { p_game_id: gameId, p_teams: teams, p_also_next: alsoNext }),
    saveResults: (gameId: number, places: (number | null)[]) => rpc<void>('games_save_results', { p_game_id: gameId, p_places: places }),
    undo: () => rpc<string | null>('games_undo'),
    reset: (removePlayers: boolean) => rpc<void>('games_reset', { p_remove_players: removePlayers }),
    resetClaim: (id: string) => rpc<void>('games_reset_claim', { p_player_id: id }),
  }
}
export type AdminApi = ReturnType<typeof adminApi>

/* ── Live updates ────────────────────────────────────────────────────────── */

/**
 * Calls `refresh` whenever anything in the games changes (every change bumps game_settings.version),
 * when the tab becomes visible again, when the network comes back, and every 20 s as a safety net.
 * `status(false)` while the realtime connection is down.
 */
export function watchGames(sb: SupabaseClient, refresh: (version?: number) => void, status?: (live: boolean) => void): () => void {
  let timer: number | undefined
  let seen: number | undefined
  // A save can bump the version several times; wait a moment and refresh once.
  const soon = (version?: number) => {
    if (version != null) seen = Math.max(seen ?? version, version)
    window.clearTimeout(timer)
    timer = window.setTimeout(() => { const v = seen; seen = undefined; refresh(v) }, 80)
  }
  let first = true
  const channel = sb
    .channel(`games-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_settings' }, (p) => soon((p.new as { version?: number })?.version))
    .subscribe((s) => {
      if (s === 'SUBSCRIBED') {
        status?.(true)
        // the page has just loaded its data; only re-check after a reconnect
        if (!first) soon()
        first = false
      }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') status?.(false)
    })
  const onVisible = () => { if (document.visibilityState === 'visible') soon() }
  const onOnline = () => soon()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  const poll = window.setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 20000)
  return () => {
    window.clearTimeout(timer)
    window.clearInterval(poll)
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', onOnline)
    sb.removeChannel(channel)
  }
}

/** Personal token remembered on this phone (from the shared /me link or a personal link). */
const TOKEN_KEY = 'briz.games.token'
export const savedToken = () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } }
export const saveToken = (t: string | null) => {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY) } catch { /* private mode */ }
}
