import { useMemo, useState } from 'react'
import { Section, Toggle, useConsole } from '../Console'
import { suggestTeamCount, type Player } from '../../../lib/games/logic'

export default function CheckinTab() {
  const { data, api, act, busy, setPlayer, setSettings } = useConsole()
  const [q, setQ] = useState('')
  const [walkIn, setWalkIn] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const players = data.players
  const present = players.filter((p) => p.present && !p.left_early).length
  const suggested = suggestTeamCount(present)
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return players
      .filter((p) => !s || p.name.toLowerCase().includes(s))
      .sort((a, b) => Number(a.left_early) - Number(b.left_early) || a.name.localeCompare(b.name))
  }, [players, q])

  const addWalkIn = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = walkIn.trim()
    if (!name) return
    // pick the least-used task here, so adding a walk-in is a single save
    const used = new Map<number, number>()
    for (const p of data.players) if (p.task_no != null) used.set(p.task_no, (used.get(p.task_no) ?? 0) + 1)
    const least = Math.min(...data.tasks.map((t) => used.get(t.task_no) ?? 0))
    const free = data.tasks.filter((t) => (used.get(t.task_no) ?? 0) === least)
    const task = free.length ? free[Math.floor(Math.random() * free.length)].task_no : null
    const ok = await act(() => api.addPlayer(name, true, task), (code) => `${name} added and checked in. Their code is ${code}`)
    if (ok) setWalkIn('')
  }

  return (
    <>
      <div className="card mb-4 flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-[52px] font-medium leading-none tabular-nums">{present}</p>
          <p className="text-muted">present of {players.filter((p) => !p.left_early).length}</p>
        </div>
        <div className="text-right">
          <p className="text-[15px]">Suggested: <strong className="font-medium">{suggested} teams</strong></p>
          {data.settings.team_count === suggested ? (
            <p className="text-[13.5px] text-pine-ink">Set to {suggested} ✓</p>
          ) : (
            <button type="button" className="btn btn-primary btn-sm mt-1" disabled={busy}
              onClick={() => setSettings({ team_count: suggested }, `Teams set to ${suggested}`)}>
              Use {suggested} (now {data.settings.team_count})
            </button>
          )}
        </div>
      </div>

      <Section title="Check-in">
        <form onSubmit={addWalkIn} className="mb-3 flex gap-2">
          <label htmlFor="walkin" className="sr-only">Walk-in name</label>
          <input id="walkin" className="field" placeholder="Add a walk-in" value={walkIn} maxLength={60} onChange={(e) => setWalkIn(e.target.value)} />
          <button className="btn btn-primary btn-sm flex-none" disabled={busy || !walkIn.trim()}>Add</button>
        </form>
        <label htmlFor="checkin-search" className="sr-only">Search players</label>
        <input id="checkin-search" type="search" className="field" placeholder="Search names" value={q} onChange={(e) => setQ(e.target.value)} />

        {players.length > 0 && players.every((p) => !p.code) && (
          <p role="status" className="mt-3 rounded-xl border border-berry/40 bg-berry/10 px-3 py-2 text-[14.5px]">
            Player codes aren’t switched on yet. Run <code>0005_games_codes.sql</code> in the Supabase SQL editor, then reload.
          </p>
        )}
        {players.length === 0 && <p className="mt-3 text-muted">No players yet. Import from RSVPs on the Setup tab, or add walk-ins above.</p>}
        <ul className="mt-2 divide-y divide-line">
          {shown.map((p) => (
            <li key={p.id} className="py-1.5">
              <div className="flex min-h-[48px] items-center gap-3">
                <button type="button" className="min-h-[44px] min-w-0 flex-1 text-left" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                  <span className={`block truncate ${p.left_early ? 'text-muted line-through' : ''}`}>{p.name}</span>
                  <span className="block text-[12.5px] text-muted">
                    {[p.is_plus_one && 'plus-one', p.left_early && 'left early', p.claimed_at && 'phone linked',
                      p.wrong_tries >= 5 && 'locked: too many wrong codes'].filter(Boolean).join(' · ') || ' '}
                  </span>
                </button>
                {p.code && (
                  <span title={`${p.name}’s code for the player page`} aria-label={`Code ${p.code.split('').join(' ')}`}
                    className={`flex-none rounded-lg border px-2 py-1 font-mono text-[17px] font-semibold tracking-[.18em] tabular-nums ${
                      p.wrong_tries >= 5 ? 'border-berry/60 text-berry' : 'border-line text-blue dark:text-ice'}`}>
                    {p.code}
                  </span>
                )}
                <Toggle
                  label={`${p.name} present`}
                  on={p.present && !p.left_early}
                  disabled={p.left_early}
                  onChange={(v) => setPlayer(p.id, { present: v })}
                />
              </div>
              {open === p.id && <PlayerEdit p={p} onClose={() => setOpen(null)} />}
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}

function PlayerEdit({ p, onClose }: { p: Player; onClose: () => void }) {
  const { api, act, busy, setPlayer } = useConsole()
  const [name, setName] = useState(p.name)
  return (
    <div className="mb-2 grid gap-2 rounded-xl bg-bg p-3">
      <div className="flex gap-2">
        <label htmlFor={`name-${p.id}`} className="sr-only">Name</label>
        <input id={`name-${p.id}`} className="field !bg-card" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn btn-primary btn-sm flex-none" disabled={busy || !name.trim() || name.trim() === p.name}
          onClick={() => setPlayer(p.id, { name: name.trim() }, 'Name saved')}>Save</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {p.left_early ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
            onClick={() => setPlayer(p.id, { left_early: false, present: true }, `${p.name} is back`)}>Back again</button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
            onClick={() => setPlayer(p.id, { left_early: true, present: false }, `${p.name} left early (points kept)`)}>Left early</button>
        )}
        {(p.claimed_at || p.wrong_tries > 0) && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
            onClick={() => confirm(`Reset ${p.name}’s phone? Any phone showing their page is signed out, and they can tap their name and type code ${p.code} again.`) && act(() => api.resetClaim(p.id), p.wrong_tries >= 5 && !p.claimed_at ? `${p.name} unlocked` : 'Phone reset')}>
            {p.wrong_tries >= 5 && !p.claimed_at ? 'Unlock' : 'Reset phone link'}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm text-berry" disabled={busy}
          onClick={async () => { if (confirm(`Remove ${p.name}? This also removes them from every round. (Undo is available.)`) && (await act(() => api.deletePlayer(p.id), `${p.name} removed`))) onClose() }}>
          Remove
        </button>
      </div>
    </div>
  )
}
