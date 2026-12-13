import { useEffect, useMemo, useState } from 'react'
import { Section, useConsole } from '../Console'
import { STATUS_STYLE } from './SetupTab'
import { teamSwatch } from '../../../components/games/ui'
import {
  TEAM_ANIMALS, TEAM_COLOURS, currentGame, normalizePlaces, ordinal, placePoints, repeatPairs, reshuffle, roundsBefore,
  sizeSpread, timeBar, type Game, type Player,
} from '../../../lib/games/logic'

export default function RunTab() {
  const { data } = useConsole()
  const game = currentGame(data.games)
  return (
    <>
      <TimeBarCard />
      {game ? <CurrentGame key={game.id} game={game} /> : (
        <Section title="All games done">
          <p>Every round is done or skipped. Head to the Scores tab for the reveal.</p>
        </Section>
      )}
      <RoundsList />
    </>
  )
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

export function useTeamsOf(gameId: number) {
  const { data } = useConsole()
  return useMemo(() => {
    const byId = new Map(data.players.map((p) => [p.id, p]))
    return data.teams
      .filter((t) => t.game_id === gameId)
      .sort((a, b) => a.team_index - b.team_index)
      .map((t) => ({
        index: t.team_index,
        label: t.label,
        members: data.members
          .filter((m) => m.game_id === gameId && m.team_index === t.team_index)
          .map((m) => byId.get(m.player_id))
          .filter((p): p is Player => !!p)
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
  }, [data, gameId])
}

const labelsFor = (g: Game) => (g.scored ? TEAM_COLOURS : TEAM_ANIMALS)

function Swatch({ index, label, big }: { index: number; label: string; big?: boolean }) {
  const s = teamSwatch(index)
  return (
    <span className={`inline-flex items-center rounded-full border font-medium ${big ? 'min-h-[32px] px-3 text-[15px]' : 'px-2.5 text-[13.5px]'}`}
      style={{ background: s.bg, color: s.fg, borderColor: s.bg === '#ffffff' ? 'var(--line)' : s.bg }}>
      {label}
    </span>
  )
}

/* ── Time bar ────────────────────────────────────────────────────────────── */

function TimeBarCard() {
  const { data, api, act, busy } = useConsole()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  const t = timeBar(now, data.settings, data.games)
  const colour = t.state === 'green' ? 'var(--pine)' : t.state === 'amber' ? 'var(--gold)' : 'var(--berry)'
  const pct = t.available > 0 ? Math.min(100, (t.needed / t.available) * 100) : 100
  return (
    <section className="card mb-4 p-4" aria-label="Time">
      <div className="flex items-baseline justify-between gap-2">
        <p><strong className="font-medium tabular-nums">{t.available}</strong> min left <span className="text-muted">· {t.needed} min planned</span></p>
        <p className="text-[14px] font-medium" style={{ color: t.state === 'amber' ? '#9a6a00' : colour }}>
          {t.state === 'green' ? `${t.slack} min spare` : t.state === 'amber' ? `Tight: ${t.slack} min spare` : `Over by ${-t.slack} min`}
        </p>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-bg" role="img" aria-label={`${Math.round(pct)}% of the time left is planned`}>
        <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: colour }} />
      </div>
      {t.suggest.length > 0 && (
        <div className="mt-3 rounded-xl bg-berry/10 p-3">
          <p className="text-[15px]">Suggested: skip <strong className="font-medium">{t.suggest.map((g) => g.name).join(', then ')}</strong></p>
          <button type="button" className="btn btn-primary btn-sm mt-2" disabled={busy}
            onClick={() => act(() => api.updateGame(t.suggest[0].id, { status: 'skipped' }), `${t.suggest[0].name} skipped`)}>
            Skip {t.suggest[0].name}
          </button>
        </div>
      )}
      <p className="mt-2 text-[12.5px] text-muted">Until the {new Date(data.settings.hard_stop).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit' })} stop, minus dinner still to come.</p>
    </section>
  )
}

/* ── Current game ────────────────────────────────────────────────────────── */

function CurrentGame({ game }: { game: Game }) {
  const { data, api, act, busy } = useConsole()
  const teams = useTeamsOf(game.id)
  const [changing, setChanging] = useState(false)
  const anyEarlierTeams = data.games.some((g) => g.sort_order < game.sort_order && data.teams.some((t) => t.game_id === g.id))
  const manual = !game.scored || !anyEarlierTeams

  const header = (
    <div className="mb-3">
      <span className={`inline-block rounded-full px-2 text-[12.5px] ${STATUS_STYLE[game.status]}`}>{game.status === 'live' ? 'Live now' : 'Up next'}</span>
      <h2 className="mt-1 text-[30px] leading-tight">{game.name}</h2>
      <p className="text-[14px] text-muted">{[game.format, `${game.planned_minutes} min`, !game.scored && 'not scored'].filter(Boolean).join(' · ')}</p>
    </div>
  )

  if (game.status === 'upcoming' && (teams.length === 0 || changing)) {
    return (
      <section className="card mb-4 p-4">
        {header}
        {manual ? (
          <ManualTeams game={game} onDone={() => setChanging(false)} />
        ) : (
          <Reshuffle game={game} onDone={() => setChanging(false)} />
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {changing && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChanging(false)}>Keep current teams</button>}
          {game.scored && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
              onClick={() => confirm(`Skip ${game.name}?`) && act(() => api.updateGame(game.id, { status: 'skipped' }), `${game.name} skipped`)}>
              Skip this game
            </button>
          )}
        </div>
      </section>
    )
  }

  if (game.status === 'upcoming') {
    return (
      <section className="card mb-4 p-4">
        {header}
        <TeamList teams={teams} />
        <div className="mt-4 grid gap-2">
          <button type="button" className="btn btn-primary w-full !min-h-[56px] text-[17px]" disabled={busy}
            onClick={() => act(() => api.updateGame(game.id, { status: 'live', started_at: new Date().toISOString() }), `${game.name} started`)}>
            Start {game.name}
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChanging(true)}>Change teams</button>
            {game.scored && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
                onClick={() => confirm(`Skip ${game.name}?`) && act(() => api.updateGame(game.id, { status: 'skipped' }), `${game.name} skipped`)}>
                Skip this game
              </button>
            )}
          </div>
        </div>
      </section>
    )
  }

  // live
  return (
    <section className="card mb-4 p-4">
      {header}
      {game.scored ? (
        <ResultsEditor game={game} />
      ) : (
        <>
          <TeamList teams={teams} />
          <button type="button" className="btn btn-primary mt-4 w-full !min-h-[56px] text-[17px]" disabled={busy}
            onClick={() => act(() => api.saveResults(game.id, []), 'Team pick done')}>
            Finish team pick
          </button>
        </>
      )}
    </section>
  )
}

function TeamList({ teams }: { teams: ReturnType<typeof useTeamsOf> }) {
  return (
    <ul className="grid gap-2">
      {teams.map((t) => (
        <li key={t.index} className="rounded-xl border border-line p-2.5" style={{ borderLeft: `8px solid ${teamSwatch(t.index).bg}` }}>
          <div className="flex items-center justify-between gap-2"><Swatch index={t.index} label={t.label} /><span className="text-[13px] text-muted">{t.members.length}</span></div>
          <p className="mt-1 text-[15px] leading-snug">{t.members.map((m) => m.name).join(', ')}</p>
        </li>
      ))}
    </ul>
  )
}

/* ── First teams, by hand ────────────────────────────────────────────────── */

function ManualTeams({ game, onDone }: { game: Game; onDone: () => void }) {
  const { data, api, act, busy } = useConsole()
  const existing = useTeamsOf(game.id)
  const k = existing.length || data.settings.team_count
  const labels = labelsFor(game).slice(0, k)
  const present = useMemo(() => data.players.filter((p) => p.present && !p.left_early).sort((a, b) => a.name.localeCompare(b.name)), [data.players])
  const [pick, setPick] = useState<Record<string, number>>(() =>
    Object.fromEntries(existing.flatMap((t) => t.members.map((m) => [m.id, t.index]))),
  )
  const [q, setQ] = useState('')
  const counts = labels.map((_, i) => present.filter((p) => pick[p.id] === i).length)
  const unassigned = present.filter((p) => pick[p.id] == null).length
  const spread = Math.max(...counts) - Math.min(...counts)
  const nextGame = !game.scored ? data.games.find((g) => g.scored && g.sort_order > game.sort_order && g.status === 'upcoming') : null

  const confirmTeams = async () => {
    const teams = labels.map((_, i) => present.filter((p) => pick[p.id] === i).map((p) => p.id))
    if (unassigned && !confirm(`${unassigned} present player${unassigned === 1 ? ' has' : 's have'} no team and will sit this round out. Continue?`)) return
    if (await act(() => api.setTeams(game.id, teams, !game.scored), 'Teams saved')) onDone()
  }

  const shown = present.filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div>
      <p className="text-[15px]">Tap each player’s {game.scored ? 'team' : 'animal'}.{nextGame && ` These teams also play ${nextGame.name}.`}</p>
      <div className="sticky top-[96px] z-10 -mx-1 mt-2 flex flex-wrap gap-1.5 bg-card px-1 py-2">
        {labels.map((l, i) => (
          <span key={l} className="inline-flex items-center gap-1"><Swatch index={i} label={`${l} ${counts[i]}`} /></span>
        ))}
        <span className="text-[13.5px] text-muted">{unassigned ? `${unassigned} to go` : 'everyone placed'}</span>
      </div>
      {spread > 1 && <p role="alert" className="mt-1 rounded-lg bg-gold/25 px-3 py-1.5 text-[14px]">Team sizes differ by {spread}. Try to keep them within one.</p>}
      {present.length === 0 && <p className="mt-2 text-muted">Nobody is checked in yet. Use the Check-in tab first.</p>}
      {present.length > 12 && (
        <input type="search" className="field mt-2" placeholder="Search names" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
      )}
      <ul className="mt-2 divide-y divide-line">
        {shown.map((p) => (
          <li key={p.id} className="py-2">
            <p className="text-[15.5px]">{p.name}</p>
            <div className="mt-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(labels.length, 3)}, minmax(0, 1fr))` }} role="radiogroup" aria-label={`${p.name}’s team`}>
              {labels.map((l, i) => {
                const on = pick[p.id] === i
                const s = teamSwatch(i)
                return (
                  <button key={l} type="button" role="radio" aria-checked={on}
                    onClick={() => setPick({ ...pick, [p.id]: i })}
                    className="min-h-[44px] rounded-xl border-2 text-[15px] font-medium"
                    style={on ? { background: s.bg, color: s.fg, borderColor: s.bg === '#ffffff' ? 'var(--ink)' : s.bg } : { borderColor: 'var(--line)' }}>
                    {l}
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary mt-3 w-full !min-h-[56px] text-[17px]" disabled={busy || present.length === 0} onClick={confirmTeams}>
        Confirm teams
      </button>
    </div>
  )
}

/* ── Smart reshuffle ─────────────────────────────────────────────────────── */

function Reshuffle({ game, onDone }: { game: Game; onDone: () => void }) {
  const { data, api, act, busy } = useConsole()
  const present = useMemo(() => data.players.filter((p) => p.present && !p.left_early), [data.players])
  const byId = useMemo(() => new Map(data.players.map((p) => [p.id, p])), [data.players])
  const history = useMemo(() => roundsBefore(data.games, data.members, game.sort_order), [data.games, data.members, game.sort_order])
  const k = Math.min(data.settings.team_count, Math.max(1, present.length))
  const make = () => reshuffle(present.map((p) => p.id), k, history).teams
  const [teams, setTeams] = useState<string[][]>(make)
  const [sel, setSel] = useState<string | null>(null)

  const mix = repeatPairs(teams, history)
  const missing = present.filter((p) => !teams.some((t) => t.includes(p.id))).length
  const extra = teams.flat().filter((id) => !present.some((p) => p.id === id)).length

  const tap = (id: string) => {
    if (!sel) return setSel(id)
    if (sel === id) return setSel(null)
    const a = teams.findIndex((t) => t.includes(sel))
    const b = teams.findIndex((t) => t.includes(id))
    if (a === b) return setSel(id)
    setTeams(teams.map((t, i) => (i === a ? t.map((x) => (x === sel ? id : x)) : i === b ? t.map((x) => (x === id ? sel : x)) : t)))
    setSel(null)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[15px]">
          Mix score: <strong className="font-medium">{mix}</strong> repeat pair{mix === 1 ? '' : 's'}
          <span className="block text-[13px] text-muted">Pairs who were teammates before. Lower is better.</span>
        </p>
        <button type="button" className="btn btn-ghost btn-sm flex-none" onClick={() => { setTeams(make()); setSel(null) }}>Reshuffle</button>
      </div>
      {(missing > 0 || extra > 0) && (
        <p role="alert" className="mt-2 rounded-lg bg-gold/25 px-3 py-1.5 text-[14px]">Check-in changed. Tap Reshuffle to include everyone present.</p>
      )}
      <p className="mt-2 text-[13.5px] text-muted">{sel ? `Now tap someone in another team to swap with ${byId.get(sel)?.name}.` : 'Tap two people in different teams to swap them.'}</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {teams.map((t, i) => (
          <li key={i} className="rounded-xl border border-line p-2.5" style={{ borderLeft: `8px solid ${teamSwatch(i).bg}` }}>
            <div className="flex items-center justify-between"><Swatch index={i} label={TEAM_COLOURS[i]} /><span className="text-[13px] text-muted">{t.length}</span></div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {t.map((id) => (
                <button key={id} type="button" onClick={() => tap(id)} aria-pressed={sel === id}
                  className={`min-h-[44px] rounded-full border px-3 text-[15px] ${sel === id ? 'border-blue bg-blue text-white' : 'border-line'}`}>
                  {byId.get(id)?.name ?? '?'}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {sizeSpread(teams) > 1 && <p role="alert" className="mt-2 text-[14px] text-berry">Team sizes differ by more than one.</p>}
      <button type="button" className="btn btn-primary mt-3 w-full !min-h-[56px] text-[17px]" disabled={busy || teams.length === 0}
        onClick={async () => { if (await act(() => api.setTeams(game.id, teams), 'Teams confirmed. The TV shows them now.')) onDone() }}>
        Confirm teams
      </button>
    </div>
  )
}

/* ── Results ─────────────────────────────────────────────────────────────── */

function ResultsEditor({ game, onDone }: { game: Game; onDone?: () => void }) {
  const { data, api, act, busy } = useConsole()
  const teams = useTeamsOf(game.id)
  const [entered, setEntered] = useState<(number | null)[]>(() =>
    teams.map((t) => data.results.find((r) => r.game_id === game.id && r.team_index === t.index)?.place ?? null),
  )
  const places = normalizePlaces(entered)
  const set = (i: number, v: number | null) => setEntered(entered.map((x, j) => (j === i ? (x === v ? null : v) : x)))

  if (teams.length === 0) return <p className="text-muted">This round has no teams.</p>

  return (
    <div>
      <p className="text-[15px]">Tap each team’s place. Two teams can share a place.</p>
      <ul className="mt-2 grid gap-2">
        {teams.map((t, i) => (
          <li key={t.index} className="rounded-xl border border-line p-2.5" style={{ borderLeft: `8px solid ${teamSwatch(t.index).bg}` }}>
            <div className="flex items-center justify-between gap-2">
              <Swatch index={t.index} label={t.label} />
              <span className="text-[13.5px] text-muted">
                {places[i] ? `${ordinal(places[i]!)} · ${placePoints(places[i], data.settings)} pts each` : 'no points'}
              </span>
            </div>
            <p className="mt-1 text-[14px] leading-snug text-muted">{t.members.map((m) => m.name).join(', ')}</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`${t.label} place`}>
              {[1, 2, 3].map((v) => (
                <button key={v} type="button" aria-pressed={entered[i] === v} onClick={() => set(i, v)}
                  className={`min-h-[48px] rounded-xl border-2 text-[16px] font-medium ${entered[i] === v ? 'border-blue bg-blue text-white' : 'border-line'}`}>
                  {ordinal(v)}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {entered.some((v, i) => v != null && places[i] !== v) && (
        <p className="mt-2 rounded-lg bg-bg px-3 py-1.5 text-[14px]">Shared places: the next team takes the place after the tie ({entered.map((v, i) => (v != null && places[i] !== v ? `${teams[i].label} → ${places[i] ? ordinal(places[i]!) : 'no place'}` : null)).filter(Boolean).join(', ')}).</p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-primary flex-1 !min-h-[56px] text-[17px]" disabled={busy || entered.every((v) => v == null)}
          onClick={async () => { if (await act(() => api.saveResults(game.id, places), `${game.name} saved`)) onDone?.() }}>
          Save results
        </button>
        {onDone && <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>}
      </div>
    </div>
  )
}

/* ── All rounds ──────────────────────────────────────────────────────────── */

function RoundsList() {
  const { data } = useConsole()
  const [editing, setEditing] = useState<number | null>(null)
  return (
    <Section title="Rounds">
      <ol className="grid gap-2">
        {data.games.map((g) => (
          <li key={g.id} className="rounded-xl border border-line p-2.5">
            <div className="flex items-center gap-2">
              <span className={`flex-none rounded-full px-2 text-[12.5px] ${STATUS_STYLE[g.status]}`}>{g.status}</span>
              <span className="min-w-0 flex-1 truncate">{g.name}</span>
              {g.scored && g.status === 'done' && editing !== g.id && (
                <button type="button" className="btn btn-ghost btn-sm flex-none" onClick={() => setEditing(g.id)}>Edit placings</button>
              )}
            </div>
            {g.status === 'done' && g.scored && editing !== g.id && <DoneSummary game={g} />}
            {editing === g.id && <div className="mt-2"><ResultsEditor game={g} onDone={() => setEditing(null)} /></div>}
          </li>
        ))}
      </ol>
    </Section>
  )
}

function DoneSummary({ game }: { game: Game }) {
  const { data } = useConsole()
  const teams = useTeamsOf(game.id)
  const placed = teams
    .map((t) => ({ t, place: data.results.find((r) => r.game_id === game.id && r.team_index === t.index)?.place ?? null }))
    .filter((x) => x.place != null)
    .sort((a, b) => a.place! - b.place!)
  return (
    <p className="mt-1 text-[13.5px] text-muted">
      {placed.length ? placed.map((x) => `${ordinal(x.place!)} ${x.t.label}`).join(' · ') : 'No placings'}
    </p>
  )
}
