import { useEffect, useState } from 'react'
import { Section, useConsole } from '../Console'
import type { Game, GameSettings } from '../../../lib/games/logic'
import { suggestTeamCount } from '../../../lib/games/logic'
import { fromKathmanduLocalInput, toKathmanduLocalInput } from '../../../lib/time'

export default function SetupTab() {
  return (
    <>
      <SettingsForm />
      <GamesList />
      <PlayersSetup />
      <ResetGames />
    </>
  )
}

/* ── Event settings ──────────────────────────────────────────────────────── */

const hhmm = (iso: string) => toKathmanduLocalInput(iso).slice(11, 16)
const withTime = (iso: string, time: string) => fromKathmanduLocalInput(`${toKathmanduLocalInput(iso).slice(0, 10)}T${time}`)

function SettingsForm() {
  const { data, api, act, busy } = useConsole()
  const s = data.settings
  const [f, setF] = useState(() => formFrom(s))
  useEffect(() => setF(formFrom(s)), [s])
  const present = data.players.filter((p) => p.present && !p.left_early).length

  const num = (k: keyof typeof f, label: string, min = 0, max = 50) => (
    <label className="block">
      <span className="text-[14px] text-muted">{label}</span>
      <input type="number" inputMode="numeric" min={min} max={max} className="field mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )
  const time = (k: 'hard_stop' | 'dinner_start' | 'dinner_end', label: string) => (
    <label className="block">
      <span className="text-[14px] text-muted">{label}</span>
      <input type="time" className="field mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )

  const save = () => {
    const n = (v: string) => Math.max(0, Math.round(Number(v) || 0))
    const patch: Partial<GameSettings> = {
      pts_first: n(f.pts_first), pts_second: n(f.pts_second), pts_third: n(f.pts_third),
      pts_task_done: n(f.pts_task_done), pts_task_filmed: n(f.pts_task_filmed),
      team_count: Math.min(6, Math.max(2, n(f.team_count))),
      hide_when_rounds_left: n(f.hide_when_rounds_left),
      hard_stop: withTime(s.hard_stop, f.hard_stop),
      dinner_start: withTime(s.dinner_start, f.dinner_start),
      dinner_end: withTime(s.dinner_end, f.dinner_end),
    }
    act(() => api.updateSettings(patch), 'Settings saved')
  }

  return (
    <Section title="Event settings">
      <p className="mb-2 text-[14px] text-muted">Points per team member for each scored round, and for the hidden task.</p>
      <div className="grid grid-cols-3 gap-2">
        {num('pts_first', '1st')}
        {num('pts_second', '2nd')}
        {num('pts_third', '3rd')}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {num('pts_task_done', 'Task completed')}
        {num('pts_task_filmed', 'Task filmed (extra)')}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {num('team_count', 'Teams', 2, 6)}
        {num('hide_when_rounds_left', 'Pause scores at rounds left', 0, 20)}
      </div>
      <p className="mt-1 text-[13.5px] text-muted">Suggested for {present} present: {suggestTeamCount(present)} teams.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {time('hard_stop', 'Games stop')}
        {time('dinner_start', 'Dinner from')}
        {time('dinner_end', 'Dinner to')}
      </div>
      <p className="mt-1 text-[13.5px] text-muted">Kathmandu time.</p>
      <button type="button" className="btn btn-primary mt-3 w-full sm:w-auto" onClick={save} disabled={busy}>Save settings</button>
    </Section>
  )
}

function formFrom(s: GameSettings) {
  return {
    pts_first: String(s.pts_first), pts_second: String(s.pts_second), pts_third: String(s.pts_third),
    pts_task_done: String(s.pts_task_done), pts_task_filmed: String(s.pts_task_filmed),
    team_count: String(s.team_count), hide_when_rounds_left: String(s.hide_when_rounds_left),
    hard_stop: hhmm(s.hard_stop), dinner_start: hhmm(s.dinner_start), dinner_end: hhmm(s.dinner_end),
  }
}

/* ── Games list ──────────────────────────────────────────────────────────── */

export const STATUS_STYLE: Record<Game['status'], string> = {
  upcoming: 'bg-bg text-muted',
  live: 'bg-berry text-white',
  done: 'bg-pine text-white',
  skipped: 'bg-line text-muted line-through',
}

function GamesList() {
  const { data, api, act, busy, setGame } = useConsole()
  const games = data.games
  const [editing, setEditing] = useState<number | 'new' | null>(null)

  const move = (i: number, d: -1 | 1) => {
    const ids = games.map((g) => g.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    act(() => api.reorder(ids))
  }

  return (
    <Section title="Games" aside={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing('new')}>Add game</button>}>
      <ol className="grid gap-2">
        {games.map((g, i) => (
          <li key={g.id} className="rounded-xl border border-line p-2.5">
            {editing === g.id ? (
              <GameForm game={g} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button type="button" aria-label={`Move ${g.name} up`} className="h-[30px] w-[40px] rounded-lg text-[18px] hover:bg-bg disabled:opacity-30" disabled={i === 0 || busy} onClick={() => move(i, -1)}>▲</button>
                  <button type="button" aria-label={`Move ${g.name} down`} className="h-[30px] w-[40px] rounded-lg text-[18px] hover:bg-bg disabled:opacity-30" disabled={i === games.length - 1 || busy} onClick={() => move(i, 1)}>▼</button>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{g.name}</p>
                  <p className="text-[13.5px] text-muted">
                    {g.planned_minutes} min · {g.scored ? `skip priority ${g.skip_priority ?? 'never'}` : 'not scored'}
                  </p>
                  <span className={`mt-1 inline-block rounded-full px-2 text-[12.5px] ${STATUS_STYLE[g.status]}`}>{g.status}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(g.id)}>Edit</button>
                  {g.status === 'skipped' ? (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setGame(g.id, { status: 'upcoming' }, `${g.name} is back on`)}>Un-skip</button>
                  ) : g.status === 'upcoming' ? (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setGame(g.id, { status: 'skipped' }, `${g.name} skipped`)}>Skip</button>
                  ) : null}
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {editing === 'new' && (
        <div className="mt-3 rounded-xl border border-line p-3">
          <GameForm onDone={() => setEditing(null)} />
        </div>
      )}
    </Section>
  )
}

function GameForm({ game, onDone }: { game?: Game; onDone: () => void }) {
  const { data, api, act, busy } = useConsole()
  const [name, setName] = useState(game?.name ?? '')
  const [format, setFormat] = useState(game?.format ?? 'Team relay')
  const [minutes, setMinutes] = useState(String(game?.planned_minutes ?? 10))
  const [prio, setPrio] = useState(game?.skip_priority == null ? '' : String(game.skip_priority))
  const [scored, setScored] = useState(game?.scored ?? true)

  const save = async () => {
    if (!name.trim()) return
    const fields = {
      name: name.trim(), format: format.trim() || null, scored,
      planned_minutes: Math.min(120, Math.max(1, Math.round(Number(minutes) || 10))),
      skip_priority: prio.trim() ? Math.min(99, Math.max(1, Math.round(Number(prio)))) : null,
    }
    const ok = await act(
      () => (game ? api.updateGame(game.id, fields) : api.addGame({ ...fields, sort_order: Math.max(-1, ...data.games.map((g) => g.sort_order)) + 1 })),
      game ? 'Game saved' : 'Game added',
    )
    if (ok) onDone()
  }

  return (
    <div className="grid gap-2">
      <label className="block"><span className="text-[14px] text-muted">Name</span>
        <input className="field mt-1" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block"><span className="text-[14px] text-muted">Format</span>
        <input className="field mt-1" value={format} maxLength={200} onChange={(e) => setFormat(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="text-[14px] text-muted">Planned minutes</span>
          <input type="number" inputMode="numeric" className="field mt-1" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        <label className="block"><span className="text-[14px] text-muted">Skip priority (1 = first)</span>
          <input type="number" inputMode="numeric" className="field mt-1" placeholder="never" value={prio} onChange={(e) => setPrio(e.target.value)} /></label>
      </div>
      <label className="flex min-h-[44px] items-center gap-2">
        <input type="checkbox" className="h-5 w-5" checked={scored} onChange={(e) => setScored(e.target.checked)} /> Scored round
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={busy || !name.trim()}>Save</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>Cancel</button>
        {game && game.status === 'upcoming' && !data.teams.some((t) => t.game_id === game.id) && (
          <button type="button" className="btn btn-ghost btn-sm ml-auto text-berry"
            onClick={async () => { if (confirm(`Delete ${game.name}?`) && (await act(() => api.deleteGame(game.id), 'Game deleted'))) onDone() }}>
            Delete
          </button>
        )}
      </div>
    </div>
  )
}

/* ── Players ─────────────────────────────────────────────────────────────── */

function PlayersSetup() {
  const { data, api, act, busy } = useConsole()
  const noTask = data.players.filter((p) => p.task_no == null).length
  return (
    <Section title="Players">
      <p className="text-[15px]">
        {data.players.length} players{noTask ? `, ${noTask} without a hidden task` : ', all with hidden tasks'}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy}
          onClick={() => act(() => api.importRsvps(), (n) => (n ? `Added ${n} player${n === 1 ? '' : 's'} from RSVPs` : 'Everyone is already imported'))}>
          Import from RSVPs
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy || !noTask}
          onClick={() => act(() => api.assignTasks(), 'Hidden tasks assigned')}>
          Assign hidden tasks
        </button>
      </div>
      <p className="mt-2 text-[13.5px] text-muted">
        Import adds guests who replied yes or maybe, and their plus-ones; running it again only adds new replies.
        Add walk-ins, check people in and edit names on the Check-in tab. Change anyone’s task on the Tasks tab.
      </p>
    </Section>
  )
}

/* ── Reset (for dry runs) ────────────────────────────────────────────────── */

/** Two steps: pick what to clear, then type RESET to confirm. */
function ResetGames() {
  const { data, api, act, busy } = useConsole()
  const [step, setStep] = useState<0 | 1>(0)
  const [removePlayers, setRemovePlayers] = useState(false)
  const [typed, setTyped] = useState('')
  const played = data.games.filter((g) => g.status !== 'upcoming').length
  const ticks = data.players.filter((p) => p.task_done || p.task_filmed).length
  const cancel = () => { setStep(0); setTyped('') }
  const go = () =>
    act(() => api.reset(removePlayers), () => {
      cancel()
      setRemovePlayers(false)
      return removePlayers ? 'Everything reset and players removed' : 'Scores and rounds reset'
    })

  return (
    <Section title="Reset games">
      <p className="text-[15px]">For test runs. Clears {played} played round{played === 1 ? '' : 's'}, all teams and placings, {ticks} hidden-task tick{ticks === 1 ? '' : 's'}, “left early”, and any reveal. Scores go back to zero.</p>
      {step === 0 ? (
        <div className="mt-3 space-y-3">
          <label className="flex items-start gap-3 text-[15px]">
            <input type="checkbox" className="mt-1 h-5 w-5 flex-none" checked={removePlayers} onChange={(e) => setRemovePlayers(e.target.checked)} />
            <span>Also remove all {data.players.length} players <span className="text-muted">(otherwise players, check-in, hidden tasks and phone links stay)</span></span>
          </label>
          <button type="button" className="btn btn-sm border border-berry text-berry" disabled={busy} onClick={() => setStep(1)}>Reset…</button>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border-2 border-berry/60 bg-berry/5 p-3">
          <p className="text-[15px] font-medium">
            {removePlayers ? 'This clears every score and round and removes all players.' : 'This clears every score and round.'} It can’t be undone.
          </p>
          <label className="mt-2 block text-[14px]" htmlFor="reset-confirm">Type RESET to confirm</label>
          <input id="reset-confirm" className="field mt-1 max-w-[220px]" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm bg-berry text-white disabled:opacity-40" disabled={busy || typed.trim().toUpperCase() !== 'RESET'} onClick={go}>
              {busy ? 'Resetting…' : removePlayers ? 'Reset everything' : 'Reset scores'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </Section>
  )
}
