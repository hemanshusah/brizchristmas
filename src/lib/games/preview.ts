import type { MyState, PublicState } from './api'

/*
  Sample data for designing the games pages without touching the database.
  Only used on the local dev server: /games?preview=board (or hidden, halftime, teams, reveal1, reveal3, final, empty)
  and /me/preview?preview=board (or hidden, final).
*/

const NAMES = [
  'Aashriya', 'Himanshu', 'Prakriti', 'Sujan', 'Anisha', 'Bibek', 'Rojina', 'Kshitij', 'Nirjala', 'Sagar', 'Pratima',
  'Dipesh', 'Smriti', 'Roshan', 'Alisha', 'Bishal', 'Shreya', 'Manish', 'Sneha', 'Prabin', 'Rachana', 'Asha’s guest',
]
const POINTS = [17, 15, 15, 14, 12, 12, 11, 10, 10, 9, 9, 8, 8, 7, 6, 6, 5, 5, 4, 3, 2, 1]

function board() {
  let rank = 0
  return NAMES.map((name, i) => {
    if (i === 0 || POINTS[i] !== POINTS[i - 1]) rank = i + 1
    return { rank, name, points: POINTS[i], tied: POINTS[i - 1] === POINTS[i] || POINTS[i + 1] === POINTS[i], left_early: name === 'Bishal' }
  })
}

const teams = [
  { index: 0, label: 'Blue', members: ['Aashriya', 'Sujan', 'Rojina', 'Sagar', 'Smriti'] },
  { index: 1, label: 'Green', members: ['Himanshu', 'Anisha', 'Kshitij', 'Pratima'] },
  { index: 2, label: 'White', members: ['Prakriti', 'Bibek', 'Nirjala', 'Dipesh', 'Roshan'] },
  { index: 3, label: 'Silver', members: ['Alisha', 'Shreya', 'Manish', 'Sneha'] },
  { index: 4, label: 'Gold', members: ['Prabin', 'Rachana', 'Asha’s guest', 'Bishal'] },
]

export function previewPublic(kind: string): PublicState {
  const now = new Date()
  const base: PublicState = {
    now: now.toISOString(), version: 1, visible: true, display_mode: 'leaderboard', rounds_left: 3, rounds_total: 6,
    hide_when_rounds_left: 2,
    current: { id: 4, name: 'Shirt and Balloon', status: 'live', scored: true, format: 'Team relay, 2 shirts', number: 4 },
    teams, teams_shown_at: null, board: board(), top5: null, reveal: null,
  }
  const ago = (s: number) => new Date(now.getTime() - s * 1000).toISOString()
  switch (kind) {
    case 'paused': return { ...base, visible: false, paused: true, paused_rounds: 2, rounds_left: 1, current: { ...base.current!, name: 'Cone Vision', number: 6, status: 'live' } }
    case 'hidden': return { ...base, visible: false, rounds_left: 2, current: { ...base.current!, name: 'Cone Vision', number: 6, status: 'upcoming' }, board: null }
    case 'halftime': return { ...base, board: null, top5: NAMES.slice(0, 5) }
    case 'teams': return { ...base, teams_shown_at: ago(5), current: { ...base.current!, status: 'upcoming' } }
    case 'empty': return { ...base, rounds_left: 6, current: { id: 1, name: 'Animal Call (team pick)', status: 'upcoming', scored: false, format: null, number: 0 }, teams: [], board: board().map((r) => ({ ...r, rank: 1, points: 0, tied: true })) }
    case 'reveal1': return { ...base, board: null, rounds_left: 0, current: null, reveal: { started_at: ago(5), stage: 1, podium: [{ place: 3, points: 15, names: ['Himanshu', 'Prakriti'] }] } }
    case 'reveal3': return { ...base, board: null, rounds_left: 0, current: null, reveal: { started_at: ago(13), stage: 3, podium: [
      { place: 3, points: 14, names: ['Sujan'] }, { place: 2, points: 15, names: ['Himanshu', 'Prakriti'] }, { place: 1, points: 17, names: ['Aashriya'] }] } }
    case 'final': return { ...base, rounds_left: 0, current: null, reveal: { started_at: ago(30), stage: 4, podium: [] } }
    default: return base
  }
}

export function previewMe(kind: string): MyState {
  const pub = previewPublic(kind)
  return {
    player: { name: kind === 'mid' ? 'Rachana' : 'Prakriti', present: true, left_early: false },
    task: { no: 23, text: 'Invent a secret "Briz Christmas handshake" and get three people to do it with you.', done: kind === 'final', filmed: false },
    team: { index: 2, label: 'White', mates: ['Bibek', 'Nirjala', 'Dipesh', 'Roshan'] },
    score: pub.board || pub.reveal?.stage === 4 ? {
      paused: !!pub.paused,
      points: 15, rank: 2, of: 22, tied: true, above_rank: 1, above_points: 17, task_points: 2,
      rounds: [
        { game: 'Blind Cup Stomp', team: 'Blue', team_index: 0, place: 1, points: 3 },
        { game: 'Pass the Parcel Quiz', team: 'Gold', team_index: 4, place: 2, points: 2 },
        { game: 'Elf Relay', team: null, team_index: null, place: null, points: 0 },
        { game: 'Shirt and Balloon', team: 'White', team_index: 2, place: 1, points: 3 },
        { game: 'Snowball Toss', team: 'Green', team_index: 1, place: 2, points: 2 },
        { game: 'Carol Charades', team: 'White', team_index: 2, place: 1, points: 3 },
      ].slice(0, kind === 'paused' ? 4 : 6),
    } : null,
    public: pub,
  }
}
