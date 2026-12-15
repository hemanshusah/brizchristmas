/*
  Games night rules, as plain functions (no imports, so `node --test` can run them directly).
  The database computes the same standings for the TV and phones (supabase/migrations/0003_games.sql,
  view games_board); the organiser console uses these.
*/

export type GameStatus = 'upcoming' | 'live' | 'done' | 'skipped'
export type Visibility = 'auto' | 'shown' | 'hidden'

export interface GameSettings {
  pts_first: number
  pts_second: number
  pts_third: number
  pts_task_done: number
  pts_task_filmed: number
  team_count: number
  hard_stop: string
  dinner_start: string
  dinner_end: string
  scores_visibility: Visibility
  hide_when_rounds_left: number
  reveal_started_at: string | null
  display_mode: 'leaderboard' | 'halftime'
  teams_shown_at: string | null
  version: number
}

export interface Player {
  id: string
  name: string
  access_token: string
  rsvp_user_id: string | null
  is_plus_one: boolean
  present: boolean
  left_early: boolean
  task_no: number | null
  task_done: boolean
  task_filmed: boolean
  claimed_at: string | null
  code: string
  wrong_tries: number
  created_at: string
}

export interface Game {
  id: number
  sort_order: number
  name: string
  scored: boolean
  format: string | null
  planned_minutes: number
  skip_priority: number | null
  status: GameStatus
  started_at: string | null
  finished_at: string | null
}

export interface TeamMember { game_id: number; team_index: number; player_id: string }
export interface GameTeam { game_id: number; team_index: number; label: string }
export interface GameResult { game_id: number; team_index: number; place: number | null }

export const TEAM_COLOURS = ['Blue', 'Green', 'White', 'Silver', 'Gold', 'Red'] as const
export const TEAM_ANIMALS = ['Cow', 'Duck', 'Cat', 'Goat', 'Dog', 'Sheep'] as const

/* ── Placings and points ─────────────────────────────────────────────────── */

/**
 * Turn what the organiser tapped (1st/2nd/3rd per team, ties allowed) into real places:
 * tied teams share a place and the next team takes the place after the tie
 * (two teams tie for 1st → both 1st, next team 3rd). Places past 3rd score nothing → null.
 */
export function normalizePlaces(entered: (number | null)[]): (number | null)[] {
  return entered.map((v) => {
    if (v == null) return null
    const place = 1 + entered.filter((o) => o != null && o < v).length
    return place <= 3 ? place : null
  })
}

export function placePoints(place: number | null, s: Pick<GameSettings, 'pts_first' | 'pts_second' | 'pts_third'>): number {
  return place === 1 ? s.pts_first : place === 2 ? s.pts_second : place === 3 ? s.pts_third : 0
}

export function taskPoints(p: Pick<Player, 'task_done' | 'task_filmed'>, s: Pick<GameSettings, 'pts_task_done' | 'pts_task_filmed'>) {
  return (p.task_done ? s.pts_task_done : 0) + (p.task_done && p.task_filmed ? s.pts_task_filmed : 0)
}

export interface BoardRow {
  player_id: string
  name: string
  present: boolean
  left_early: boolean
  round_points: number
  task_points: number
  first_places: number
  task_level: number
  total: number
  rank: number
  tied: boolean
  /** points per scored round, by game id (for the scoresheet) */
  byGame: Record<number, number>
}

/**
 * Standings: total, then most 1st places, then task (filmed > completed > not done), then name.
 * Players level on the first three share a rank and are marked tied (run a sudden-death round).
 * Includes everyone present, everyone who left early, and anyone who has played a round.
 */
export function computeBoard(
  players: Player[],
  games: Game[],
  members: TeamMember[],
  results: GameResult[],
  s: GameSettings,
): BoardRow[] {
  const doneScored = new Set(games.filter((g) => g.scored && g.status === 'done').map((g) => g.id))
  const place = new Map(results.map((r) => [`${r.game_id}:${r.team_index}`, r.place]))
  const played = new Set(members.map((m) => m.player_id))
  const rows: BoardRow[] = players
    .filter((p) => p.present || p.left_early || played.has(p.id))
    .map((p) => ({
      player_id: p.id, name: p.name, present: p.present, left_early: p.left_early,
      round_points: 0, task_points: taskPoints(p, s), first_places: 0,
      task_level: (p.task_done ? 1 : 0) + (p.task_done && p.task_filmed ? 1 : 0),
      total: 0, rank: 0, tied: false, byGame: {},
    }))
  const byId = new Map(rows.map((r) => [r.player_id, r]))
  for (const m of members) {
    const row = byId.get(m.player_id)
    if (!row || !doneScored.has(m.game_id)) continue
    const pl = place.get(`${m.game_id}:${m.team_index}`) ?? null
    const pts = placePoints(pl, s)
    row.round_points += pts
    row.byGame[m.game_id] = pts
    if (pl === 1) row.first_places++
  }
  for (const r of rows) r.total = r.round_points + r.task_points

  const cmp = (a: BoardRow, b: BoardRow) => b.total - a.total || b.first_places - a.first_places || b.task_level - a.task_level
  rows.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  rows.forEach((r, i) => {
    r.rank = i > 0 && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1
  })
  const counts = new Map<number, number>()
  for (const r of rows) counts.set(r.rank, (counts.get(r.rank) ?? 0) + 1)
  for (const r of rows) r.tied = (counts.get(r.rank) ?? 0) > 1
  return rows
}

/* ── Score visibility ────────────────────────────────────────────────────── */

/** Scored rounds still to play (not done, not skipped). */
export const roundsLeft = (games: Game[]) => games.filter((g) => g.scored && (g.status === 'upcoming' || g.status === 'live')).length

/** Whether players and the TV can see scores. In auto they hide once `hide_when_rounds_left` or fewer rounds remain. */
export function scoresVisible(s: Pick<GameSettings, 'scores_visibility' | 'hide_when_rounds_left'>, games: Game[]): boolean {
  if (s.scores_visibility === 'shown') return true
  if (s.scores_visibility === 'hidden') return false
  return roundsLeft(games) > s.hide_when_rounds_left
}

/** The round in play, or the next one up. */
export function currentGame(games: Game[]): Game | null {
  const sorted = [...games].sort((a, b) => a.sort_order - b.sort_order)
  return sorted.find((g) => g.status === 'live') ?? sorted.find((g) => g.status === 'upcoming') ?? null
}

/* ── Teams ───────────────────────────────────────────────────────────────── */

/** Suggested team count: 4 for up to 20 present players, 5 from 21. */
export function suggestTeamCount(present: number): number {
  const n = present <= 20 ? 4 : 5
  return Math.max(2, Math.min(n, 6, Math.max(2, Math.floor(present / 2))))
}

/** Team sizes for n players in k teams: the first n % k teams get one extra. */
export function teamSizes(n: number, k: number): number[] {
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0))
}

/** Largest minus smallest team size. More than 1 deserves a warning. */
export const sizeSpread = (teams: string[][]) =>
  teams.length ? Math.max(...teams.map((t) => t.length)) - Math.min(...teams.map((t) => t.length)) : 0

/** One earlier round: which team each player was in. Oldest first. */
export type Round = string[][]

/** Earlier scored rounds' teams (oldest first), excluding `exceptGameId`. */
export function roundsBefore(games: Game[], members: TeamMember[], beforeSortOrder: number): Round[] {
  return [...games]
    .filter((g) => g.scored && g.status !== 'skipped' && g.sort_order < beforeSortOrder)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((g) => {
      const teams: string[][] = []
      for (const m of members) if (m.game_id === g.id) (teams[m.team_index] ??= []).push(m.player_id)
      return teams.filter(Boolean)
    })
    .filter((r) => r.length > 0)
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

/** Pairs in these teams who were teammates in any earlier round. The "mix score": lower is better. */
export function repeatPairs(teams: string[][], history: Round[]): number {
  const seen = new Set<string>()
  for (const round of history) for (const t of round) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) seen.add(pairKey(t[i], t[j]))
  let n = 0
  for (const t of teams) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (seen.has(pairKey(t[i], t[j]))) n++
  return n
}

/** Small seeded random number generator, so tests are repeatable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Shuffle { teams: string[][]; repeatPairs: number; cost: number }

/**
 * New balanced teams that mix people up:
 * - sizes differ by at most one;
 * - as few pairs as possible who were already teammates, recent rounds weighing more;
 * - nobody in a smallest team twice in a row, where it can be helped.
 * A few hundred random shuffles, then greedy swaps on the best few.
 */
export function reshuffle(playerIds: string[], k: number, history: Round[], rng: () => number = Math.random, tries = 300): Shuffle {
  const n = playerIds.length
  k = Math.max(1, Math.min(k, n || 1))
  const idx = new Map(playerIds.map((id, i) => [id, i]))

  // pair weights: most recent round 1, the one before 1/2, then 1/3 …
  const w = Array.from({ length: n }, () => new Float64Array(n))
  history.forEach((round, r) => {
    const weight = 1 / (history.length - r)
    for (const team of round) {
      const ids = team.map((id) => idx.get(id)).filter((i): i is number => i !== undefined)
      for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
        w[ids[a]][ids[b]] += weight
        w[ids[b]][ids[a]] += weight
      }
    }
  })
  // who sat in a smallest team last round (only when sizes differed)
  const wasSmall = new Uint8Array(n)
  const last = history[history.length - 1]
  if (last && sizeSpread(last) > 0) {
    const min = Math.min(...last.map((t) => t.length))
    for (const t of last) if (t.length === min) for (const id of t) { const i = idx.get(id); if (i !== undefined) wasSmall[i] = 1 }
  }
  const SMALL_PENALTY = 0.75

  const sizes = teamSizes(n, k)
  const minSize = Math.min(...sizes)
  const small = sizes.map((sz) => sizes.some((o) => o > sz) && sz === minSize)

  const teamCost = (t: number[], ti: number) => {
    let c = 0
    for (let a = 0; a < t.length; a++) {
      for (let b = a + 1; b < t.length; b++) c += w[t[a]][t[b]]
      if (small[ti] && wasSmall[t[a]]) c += SMALL_PENALTY
    }
    return c
  }
  const totalCost = (teams: number[][]) => teams.reduce((c, t, i) => c + teamCost(t, i), 0)

  const randomTeams = (): number[][] => {
    const order = Array.from({ length: n }, (_, i) => i)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    const teams: number[][] = []
    let at = 0
    for (const sz of sizes) { teams.push(order.slice(at, at + sz)); at += sz }
    return teams
  }

  // how much player p costs in team t (ignoring `skip`)
  const link = (p: number, t: number[], ti: number, skip: number) => {
    let c = small[ti] && wasSmall[p] ? SMALL_PENALTY : 0
    for (const x of t) if (x !== p && x !== skip) c += w[p][x]
    return c
  }
  const improve = (teams: number[][]) => {
    for (let pass = 0; pass < 25; pass++) {
      let better = false
      for (let A = 0; A < teams.length; A++) for (let B = A + 1; B < teams.length; B++) {
        for (let i = 0; i < teams[A].length; i++) for (let j = 0; j < teams[B].length; j++) {
          const a = teams[A][i], b = teams[B][j]
          const before = link(a, teams[A], A, -1) + link(b, teams[B], B, -1)
          const after = link(b, teams[A], A, a) + link(a, teams[B], B, b)
          if (after < before - 1e-9) { teams[A][i] = b; teams[B][j] = a; better = true }
        }
      }
      if (!better) break
    }
    return teams
  }

  const pool: { teams: number[][]; cost: number }[] = []
  for (let i = 0; i < Math.max(1, tries); i++) {
    const t = randomTeams()
    pool.push({ teams: t, cost: totalCost(t) })
  }
  pool.sort((a, b) => a.cost - b.cost)
  let best = pool[0]
  for (const cand of pool.slice(0, 6)) {
    const t = improve(cand.teams.map((x) => [...x]))
    const c = totalCost(t)
    if (c < best.cost) best = { teams: t, cost: c }
  }
  const teams = best.teams.map((t) => t.map((i) => playerIds[i]))
  return { teams, cost: best.cost, repeatPairs: repeatPairs(teams, history) }
}

/** Plain random balanced teams (the baseline the reshuffle must beat). */
export function randomTeams(playerIds: string[], k: number, rng: () => number = Math.random): string[][] {
  return reshuffle(playerIds, k, [], rng, 1).teams
}

/* ── Time ────────────────────────────────────────────────────────────────── */

export interface TimeBar {
  /** minutes until the hard stop, minus dinner time still to come */
  available: number
  /** planned minutes of every round not yet done or skipped */
  needed: number
  slack: number
  state: 'green' | 'amber' | 'red'
  /** rounds to skip (by skip priority) so the plan fits; empty unless red */
  suggest: Game[]
}

export function timeBar(now: Date, s: Pick<GameSettings, 'hard_stop' | 'dinner_start' | 'dinner_end'>, games: Game[]): TimeBar {
  const t = now.getTime()
  const stop = new Date(s.hard_stop).getTime()
  const dStart = new Date(s.dinner_start).getTime()
  const dEnd = new Date(s.dinner_end).getTime()
  const left = Math.max(0, stop - t)
  const dinnerLeft = Math.max(0, Math.min(dEnd, stop) - Math.max(dStart, t))
  const available = Math.floor((left - dinnerLeft) / 60000)
  const remaining = games.filter((g) => g.status === 'upcoming' || g.status === 'live')
  const needed = remaining.reduce((m, g) => m + g.planned_minutes, 0)
  const slack = available - needed
  const state = slack < 0 ? 'red' : slack < 5 ? 'amber' : 'green'
  const suggest: Game[] = []
  if (state === 'red') {
    let over = -slack
    const candidates = remaining
      .filter((g) => g.status === 'upcoming' && g.skip_priority != null)
      .sort((a, b) => a.skip_priority! - b.skip_priority! || a.sort_order - b.sort_order)
    for (const g of candidates) {
      if (over <= 0) break
      suggest.push(g)
      over -= g.planned_minutes
    }
  }
  return { available, needed, slack, state, suggest }
}

/* ── Wording ─────────────────────────────────────────────────────────────── */

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/* ── One player's round-by-round points (mirrors games_my_rounds in SQL) ─── */

export interface RoundLine { game: string; team: string | null; team_index: number | null; place: number | null; points: number }

export function roundBreakdown(
  playerId: string,
  d: { games: Game[]; teams: GameTeam[]; members: TeamMember[]; results: GameResult[]; settings: Pick<GameSettings, 'pts_first' | 'pts_second' | 'pts_third'> },
): RoundLine[] {
  return d.games
    .filter((g) => g.scored && g.status === 'done')
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((g) => {
      const m = d.members.find((x) => x.game_id === g.id && x.player_id === playerId)
      if (!m) return { game: g.name, team: null, team_index: null, place: null, points: 0 }
      const place = d.results.find((r) => r.game_id === g.id && r.team_index === m.team_index)?.place ?? null
      const team = d.teams.find((t) => t.game_id === g.id && t.team_index === m.team_index)?.label ?? null
      return { game: g.name, team, team_index: m.team_index, place, points: placePoints(place, d.settings) }
    })
}
