// Unit tests for the games rules. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeBoard, mulberry32, roundBreakdown, normalizePlaces, placePoints, randomTeams, repeatPairs, reshuffle, scoresVisible,
  sizeSpread, suggestTeamCount, timeBar,
  type Game, type GameResult, type GameSettings, type Player, type Round, type TeamMember,
} from '../src/lib/games/logic.ts'

const S: GameSettings = {
  pts_first: 3, pts_second: 2, pts_third: 1, pts_task_done: 2, pts_task_filmed: 4, team_count: 4,
  hard_stop: '2026-12-18T20:20:00+05:45', dinner_start: '2026-12-18T19:00:00+05:45', dinner_end: '2026-12-18T19:45:00+05:45',
  scores_visibility: 'auto', hide_when_rounds_left: 2, reveal_started_at: null, display_mode: 'leaderboard',
  teams_shown_at: null, version: 0,
}

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id, name: id, access_token: id.padEnd(32, 'x'), rsvp_user_id: null, is_plus_one: false, present: true, left_early: false,
  task_no: null, task_done: false, task_filmed: false, claimed_at: null, created_at: '', code: '0000', wrong_tries: 0, ...extra,
})
const game = (id: number, extra: Partial<Game> = {}): Game => ({
  id, sort_order: id, name: `Game ${id}`, scored: true, format: null, planned_minutes: 10, skip_priority: id,
  status: 'upcoming', started_at: null, finished_at: null, ...extra,
})

/** teams: one array of player ids per team; places: one per team */
function round(gameId: number, teams: string[][], places: (number | null)[]) {
  const members: TeamMember[] = teams.flatMap((t, i) => t.map((p) => ({ game_id: gameId, team_index: i, player_id: p })))
  const results: GameResult[] = places.map((place, i) => ({ game_id: gameId, team_index: i, place }))
  return { members, results }
}

/* ── Points ─────────────────────────────────────────────────────────────── */

test('every member of a placed team scores the place points; others score 0', () => {
  const players = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => player(id))
  const r = round(1, [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h']], [1, 2, 3, null])
  const board = computeBoard(players, [game(1, { status: 'done' })], r.members, r.results, S)
  const pts = Object.fromEntries(board.map((x) => [x.player_id, x.total]))
  assert.deepEqual(pts, { a: 3, b: 3, c: 2, d: 2, e: 1, f: 1, g: 0, h: 0 })
})

test('ties: two teams tie for 1st, both get 3 and the next team gets 1 (3rd), not 2', () => {
  assert.deepEqual(normalizePlaces([1, 1, 2, null]), [1, 1, 3, null])
  assert.deepEqual(normalizePlaces([1, 2, 2, 3]), [1, 2, 2, null])
  assert.deepEqual(normalizePlaces([1, 1, 1, 2]), [1, 1, 1, null])
  assert.deepEqual(normalizePlaces([2, 1, 3, null]), [2, 1, 3, null])
  assert.deepEqual(normalizePlaces([null, null]), [null, null])
  const players = ['a', 'b', 'c', 'd'].map((id) => player(id))
  const r = round(1, [['a'], ['b'], ['c'], ['d']], normalizePlaces([1, 1, 2, 3]))
  const board = computeBoard(players, [game(1, { status: 'done' })], r.members, r.results, S)
  assert.deepEqual(board.map((x) => [x.player_id, x.total]), [['a', 3], ['b', 3], ['c', 1], ['d', 0]])
})

test('skipped and unfinished rounds award nothing', () => {
  const players = ['a', 'b'].map((id) => player(id))
  const r1 = round(1, [['a'], ['b']], [1, 2])
  const r2 = round(2, [['a'], ['b']], [1, 2])
  const r3 = round(3, [['a'], ['b']], [1, 2])
  const games = [game(1, { status: 'skipped' }), game(2, { status: 'live' }), game(3, { status: 'done' })]
  const board = computeBoard(players, games, [...r1.members, ...r2.members, ...r3.members], [...r1.results, ...r2.results, ...r3.results], S)
  assert.equal(board.find((x) => x.player_id === 'a')!.total, 3)
  assert.equal(board.find((x) => x.player_id === 'b')!.total, 2)
})

test('round-by-round lines add up to the round points, in playing order', () => {
  const players = ['a', 'b', 'c'].map((id) => player(id))
  const r1 = round(1, [['a'], ['b']], [1, 2])
  const r2 = round(2, [['b'], ['a']], [null, 3])
  const r3 = round(3, [['a'], ['b']], [1, 2]) // still live: not listed
  const games = [game(2, { status: 'done', sort_order: 5 }), game(1, { status: 'done' }), game(3, { status: 'live' }), game(0, { scored: false, status: 'done' })]
  const d = { games, teams: [], members: [...r1.members, ...r2.members, ...r3.members], results: [...r1.results, ...r2.results, ...r3.results], settings: S }
  const a = roundBreakdown('a', d)
  assert.deepEqual(a.map((l) => [l.game, l.place, l.points]), [['Game 1', 1, 3], ['Game 2', 3, 1]])
  const board = computeBoard(players, games, d.members, d.results, S)
  for (const id of ['a', 'b', 'c']) {
    assert.equal(roundBreakdown(id, d).reduce((n, l) => n + l.points, 0), board.find((x) => x.player_id === id)!.round_points)
  }
  assert.deepEqual(roundBreakdown('c', d).map((l) => l.team_index), [null, null], 'sat out both rounds')
})

test('unscored rounds (the team pick) award nothing', () => {
  const r = round(0, [['a'], ['b']], [1, 2])
  const board = computeBoard([player('a'), player('b')], [game(0, { scored: false, status: 'done' })], r.members, r.results, S)
  assert.deepEqual(board.map((x) => x.total), [0, 0])
})

test('hidden task: completed +2, filmed +4 more; filmed without completed counts nothing', () => {
  const players = [player('a', { task_done: true }), player('b', { task_done: true, task_filmed: true }), player('c', { task_filmed: true })]
  const board = computeBoard(players, [], [], [], S)
  const pts = Object.fromEntries(board.map((x) => [x.player_id, x.total]))
  assert.deepEqual(pts, { a: 2, b: 6, c: 0 })
})

test('point values come from settings', () => {
  const s = { ...S, pts_first: 5, pts_second: 3, pts_third: 2, pts_task_done: 1, pts_task_filmed: 1 }
  assert.equal(placePoints(1, s), 5)
  assert.equal(placePoints(3, s), 2)
  assert.equal(placePoints(null, s), 0)
  const r = round(1, [['a'], ['b']], [1, 3])
  const board = computeBoard([player('a'), player('b', { task_done: true, task_filmed: true })], [game(1, { status: 'done' })], r.members, r.results, s)
  assert.deepEqual(board.map((x) => [x.player_id, x.total]), [['a', 5], ['b', 4]])
})

test('players who left early keep their points; players not here and never played are not listed', () => {
  const r = round(1, [['a'], ['b']], [1, 2])
  const players = [player('a', { present: false, left_early: true }), player('b'), player('z', { present: false })]
  const board = computeBoard(players, [game(1, { status: 'done' })], r.members, r.results, S)
  assert.deepEqual(board.map((x) => [x.player_id, x.total]), [['a', 3], ['b', 2]])
})

/* ── Leaderboard order ──────────────────────────────────────────────────── */

test('order: total, then most 1st places, then task (filmed > completed), then alphabetical with a tie', () => {
  // round 1: x 1st (3); round 2: y 2nd (2) + y 3rd... build totals directly
  const games = [game(1, { status: 'done' }), game(2, { status: 'done' }), game(3, { status: 'done' })]
  const r1 = round(1, [['Xena'], ['Yuri'], ['Zoe'], ['Amy'], ['Bob']], [1, 2, 2, null, null])
  const r2 = round(2, [['Xena'], ['Yuri'], ['Zoe'], ['Amy'], ['Bob']], [null, 3, 3, null, null])
  const r3 = round(3, [['Xena'], ['Yuri'], ['Zoe'], ['Amy'], ['Bob']], [null, null, null, null, null])
  const players = [
    player('Xena'), // 3 points, one 1st
    player('Yuri'), // 2+1 = 3 points, no 1st
    player('Zoe'), // 3 points, no 1st
    player('Amy', { task_done: true }), // 2 points
    player('Bob', { task_done: true }), // 2 points, same as Amy
  ]
  const board = computeBoard(players, games, [...r1.members, ...r2.members, ...r3.members], [...r1.results, ...r2.results, ...r3.results], S)
  assert.deepEqual(board.map((x) => `${x.rank}${x.tied ? '=' : ''} ${x.name}`), ['1 Xena', '2= Yuri', '2= Zoe', '4= Amy', '4= Bob'])
})

test('task level breaks a tie on points and 1st places', () => {
  const s = { ...S, pts_task_done: 2, pts_task_filmed: 0 }
  // both 2 points: A from round, B from task done + filmed (filmed worth 0 here) — B wins on task level
  const r = round(1, [['A'], ['B']], [2, null])
  const board = computeBoard([player('A'), player('B', { task_done: true, task_filmed: true })], [game(1, { status: 'done' })], r.members, r.results, s)
  assert.deepEqual(board.map((x) => [x.name, x.rank, x.tied]), [['B', 1, false], ['A', 2, false]])
})

/* ── Auto-hide ──────────────────────────────────────────────────────────── */

test('auto: scores hide once 2 or fewer scored rounds are left, counting skips', () => {
  const six = [1, 2, 3, 4, 5, 6].map((i) => game(i))
  const set = (done: number[], skipped: number[] = [], live: number[] = []) =>
    six.map((g) => ({ ...g, status: done.includes(g.id) ? 'done' : skipped.includes(g.id) ? 'skipped' : live.includes(g.id) ? 'live' : 'upcoming' }) as Game)
  assert.equal(scoresVisible(S, set([1, 2, 3])), true) // 3 left
  assert.equal(scoresVisible(S, set([1, 2, 3], [], [4])), true) // 4 live counts as left: 3
  assert.equal(scoresVisible(S, set([1, 2, 3, 4])), false) // 2 left
  assert.equal(scoresVisible(S, set([1, 2, 3], [5])), false) // a skip brings it to 2 left
  assert.equal(scoresVisible(S, set([1, 2], [5])), true) // 3 left
  // un-skip: back to 3 left
  assert.equal(scoresVisible(S, set([1, 2, 3])), true)
  // unscored rounds never count
  assert.equal(scoresVisible(S, [...set([1, 2, 3]), game(0, { scored: false })]), true)
  // manual switch wins; threshold is configurable
  assert.equal(scoresVisible({ ...S, scores_visibility: 'shown' }, set([1, 2, 3, 4, 5])), true)
  assert.equal(scoresVisible({ ...S, scores_visibility: 'hidden' }, set([])), false)
  assert.equal(scoresVisible({ ...S, hide_when_rounds_left: 3 }, set([1, 2, 3])), false)
})

/* ── Teams ──────────────────────────────────────────────────────────────── */

test('suggested team count: 4 up to 20 players, 5 from 21', () => {
  assert.equal(suggestTeamCount(20), 4)
  assert.equal(suggestTeamCount(21), 5)
  assert.equal(suggestTeamCount(15), 4)
  assert.equal(suggestTeamCount(30), 5)
  assert.equal(suggestTeamCount(5), 2)
})

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(2, '0')}`)

test('reshuffle: balanced sizes, everyone exactly once', () => {
  for (const [n, k] of [[22, 5], [20, 4], [17, 4], [30, 6], [7, 3]]) {
    const players = ids(n)
    const { teams } = reshuffle(players, k, [], mulberry32(n * k))
    assert.equal(teams.length, k)
    assert.ok(sizeSpread(teams) <= 1, `${n}/${k} spread`)
    assert.deepEqual(teams.flat().sort(), [...players].sort())
  }
})

test('reshuffle: fewer repeat pairs than random teams over 100 runs', () => {
  const players = ids(22)
  let smart = 0, random = 0
  for (let run = 0; run < 100; run++) {
    const rng = mulberry32(1000 + run)
    const history: Round[] = []
    for (let r = 0; r < 3; r++) history.push(randomTeams(players, 5, rng))
    smart += reshuffle(players, 5, history, rng).repeatPairs
    random += repeatPairs(randomTeams(players, 5, rng), history)
  }
  assert.ok(smart < random * 0.5, `smart ${smart} vs random ${random}`)
})

test('reshuffle: avoids the same person in the smallest team twice in a row', () => {
  const players = ids(21) // 5 teams: 5,4,4,4,4
  const rng = mulberry32(7)
  const prev = reshuffle(players, 5, [], rng).teams
  const small = new Set(prev.filter((t) => t.length === 4).flat())
  const next = reshuffle(players, 5, [prev], rng).teams
  const again = next.filter((t) => t.length === 4).flat().filter((p) => small.has(p)).length
  // 16 of 21 were in a small team; only 5 seats are in the big team, so at least 11 must repeat.
  // The point: it should not be worse than needed by much.
  assert.ok(again <= 13, `again ${again}`)
  // with 6 teams of 22 (4,4,4,4,3,3) only 6 sit in small teams; they should all move up
  const p22 = ids(22)
  const a = reshuffle(p22, 6, [], mulberry32(3)).teams
  const was = new Set(a.filter((t) => t.length === 3).flat())
  const b = reshuffle(p22, 6, [a], mulberry32(4)).teams
  assert.equal(b.filter((t) => t.length === 3).flat().filter((p) => was.has(p)).length, 0)
})

test('reshuffle: late arrivals and early leavers are handled by who is passed in', () => {
  const players = ids(20)
  const r1 = reshuffle(players, 4, [], mulberry32(1)).teams
  const now = [...players.slice(1), 'late'] // p00 left, "late" arrived
  const { teams } = reshuffle(now, 4, [r1], mulberry32(2))
  assert.ok(teams.flat().includes('late'))
  assert.ok(!teams.flat().includes('p00'))
  assert.ok(sizeSpread(teams) <= 1)
})

test('reshuffle: finishes in under 200 ms for 30 players with history', () => {
  const players = ids(30)
  const rng = mulberry32(99)
  const history: Round[] = [1, 2, 3, 4, 5].map(() => randomTeams(players, 6, rng))
  const t0 = performance.now()
  reshuffle(players, 6, history, rng)
  const ms = performance.now() - t0
  assert.ok(ms < 200, `${ms.toFixed(1)} ms`)
})

/* ── Time bar ───────────────────────────────────────────────────────────── */

const at = (hhmm: string) => new Date(`2026-12-18T${hhmm}:00+05:45`)

test('time bar: subtracts dinner still to come, green/amber/red', () => {
  const games = [game(1, { planned_minutes: 30 }), game(2, { planned_minutes: 30, status: 'done' })]
  // 18:30 → 20:20 = 110 min, minus 45 dinner = 65 available; 30 needed
  let t = timeBar(at('18:30'), S, games)
  assert.equal(t.available, 65)
  assert.equal(t.needed, 30)
  assert.equal(t.state, 'green')
  // during dinner at 19:30: 50 min to stop, 15 dinner left → 35
  t = timeBar(at('19:30'), S, games)
  assert.equal(t.available, 35)
  assert.equal(t.state, 'green')
  // amber: fits with under 5 minutes spare
  t = timeBar(at('19:30'), S, [game(1, { planned_minutes: 33 })])
  assert.equal(t.state, 'amber')
  // past the stop: nothing available
  assert.equal(timeBar(at('20:30'), S, games).available, 0)
})

test('time bar: when red, suggests skips by skip priority until the plan fits; never live or done rounds', () => {
  const games = [
    game(1, { planned_minutes: 10, skip_priority: 3, status: 'live' }),
    game(2, { planned_minutes: 8, skip_priority: 4 }),
    game(3, { planned_minutes: 6, skip_priority: 5 }),
    game(4, { planned_minutes: 10, skip_priority: 2 }),
    game(5, { planned_minutes: 8, skip_priority: 1 }),
    game(6, { planned_minutes: 10, skip_priority: 6 }),
    game(0, { planned_minutes: 7, skip_priority: null, scored: false, status: 'done' }),
  ]
  // 19:55 → 20:20 = 25 available; needed 52 → over by 27: skip 5 (8), 4 (10), then 2 (8)… 26 < 27 → also 3 (6)
  const t = timeBar(at('19:55'), S, games)
  assert.equal(t.state, 'red')
  assert.deepEqual(t.suggest.map((g) => g.id), [5, 4, 2, 3])
  // over by 5 → only the first
  const t2 = timeBar(at('19:55'), S, games.filter((g) => [1, 5, 6].includes(g.id)).map((g) => (g.id === 6 ? { ...g, planned_minutes: 12 } : g)))
  assert.equal(t2.needed, 30)
  assert.deepEqual(t2.suggest.map((g) => g.id), [5])
})
