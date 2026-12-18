import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { OrganiserGate } from '../../components/OrganiserGate'
import { supabase } from '../../lib/supabase'
import { adminApi, loadAdmin, watchGames, type AdminApi, type AdminData } from '../../lib/games/api'
import { computeBoard, scoresVisible, type BoardRow, type Game, type GameSettings, type Player } from '../../lib/games/logic'
import SetupTab from './console/SetupTab'
import CheckinTab from './console/CheckinTab'
import RunTab from './console/RunTab'
import TasksTab from './console/TasksTab'
import ScoresTab from './console/ScoresTab'
import PrintTab from './console/PrintTab'
import CardsTab from './console/CardsTab'

/* Organiser games console: /masu/games. Phone first, one-handed. */

export interface ConsoleCtx {
  data: AdminData
  api: AdminApi
  board: BoardRow[]
  /**
   * Run an organiser action: shows progress and errors, then reloads. Resolves true on success.
   * With `optimistic`, the screen changes at once and the console stays usable while it saves.
   */
  act: <T>(fn: () => Promise<T>, done?: string | ((result: T) => string), optimistic?: (d: AdminData) => AdminData) => Promise<boolean>
  busy: boolean
  reload: () => Promise<void>
  /** Instant edits (screen first, save in the background) */
  setPlayer: (id: string, patch: Partial<Player>, done?: string) => Promise<boolean>
  setGame: (id: number, patch: Partial<Game>, done?: string) => Promise<boolean>
  setSettings: (patch: Partial<GameSettings>, done?: string) => Promise<boolean>
}
const Ctx = createContext<ConsoleCtx | null>(null)
export const useConsole = () => useContext(Ctx)!

const TABS = [
  { id: 'setup', label: 'Setup' },
  { id: 'checkin', label: 'Check-in' },
  { id: 'run', label: 'Run' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'scores', label: 'Scores' },
  { id: 'cards', label: 'Cards' },
  { id: 'print', label: 'Print' },
] as const
type Tab = (typeof TABS)[number]['id']

export default function Console() {
  return (
    <OrganiserGate
      compact
      title="Games"
      docTitle="Games console · Briz Christmas"
      section="games"
    >
      {() => (supabase ? <ConsoleBody /> : <p className="p-6">Supabase is not configured.</p>)}
    </OrganiserGate>
  )
}

function ConsoleBody() {
  const sb = supabase!
  const api = useMemo(() => adminApi(sb), [sb])
  const [data, setData] = useState<AdminData | null>(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('briz.games.tab') as Tab) || 'run')
  const toastTimer = useRef<number | undefined>(undefined)

  // One load at a time; calls made meanwhile collapse into a single follow-up load.
  const versionRef = useRef(-1)
  const loading = useRef<Promise<void> | null>(null)
  const again = useRef(false)
  const reload = useCallback(async (): Promise<void> => {
    if (loading.current) {
      again.current = true
      return loading.current
    }
    loading.current = (async () => {
      do {
        again.current = false
        try {
          const d = await loadAdmin(sb)
          versionRef.current = d.settings.version
          setData(d)
        } catch (e) {
          setError((e as Error).message)
        }
      } while (again.current)
      loading.current = null
    })()
    return loading.current
  }, [sb])

  useEffect(() => {
    reload()
    // Live changes (another organiser, or our own saves): skip versions we already have.
    return watchGames(sb, (v) => { if (v == null || v > versionRef.current) reload() })
  }, [sb, reload])

  useEffect(() => { sessionStorage.setItem('briz.games.tab', tab) }, [tab])

  const flash = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3500)
  }

  const act = useCallback(async <T,>(fn: () => Promise<T>, done?: string | ((result: T) => string), optimistic?: (d: AdminData) => AdminData) => {
    setError('')
    if (optimistic) {
      setData((d) => (d ? optimistic(d) : d))
      try {
        const r = await fn()
        if (done) flash(typeof done === 'function' ? done(r) : done)
        reload()
        return true
      } catch (e) {
        setError(friendly((e as Error).message))
        reload() // put the screen back to what was saved
        return false
      }
    }
    setBusy(true)
    try {
      const r = await fn()
      await reload()
      if (done) flash(typeof done === 'function' ? done(r) : done)
      return true
    } catch (e) {
      setError(friendly((e as Error).message))
      return false
    } finally {
      setBusy(false)
    }
  }, [reload])

  const setPlayer = useCallback((id: string, patch: Partial<Player>, done?: string) =>
    act(() => api.updatePlayer(id, patch), done, (d) => ({ ...d, players: d.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) })), [act, api])
  const setGame = useCallback((id: number, patch: Partial<Game>, done?: string) =>
    act(() => api.updateGame(id, patch), done, (d) => ({ ...d, games: d.games.map((g) => (g.id === id ? { ...g, ...patch } : g)) })), [act, api])
  const setSettings = useCallback((patch: Partial<GameSettings>, done?: string) =>
    act(() => api.updateSettings(patch), done, (d) => ({ ...d, settings: { ...d.settings, ...patch } })), [act, api])

  const board = useMemo(
    () => (data ? computeBoard(data.players, data.games, data.members, data.results, data.settings) : []),
    [data],
  )

  if (!data) {
    return <main className="p-6">{error ? <p role="alert" className="text-berry">{error}</p> : <p className="text-muted">Loading games…</p>}</main>
  }

  const visible = scoresVisible(data.settings, data.games)
  const ctx: ConsoleCtx = { data, api, board, act, busy, reload, setPlayer, setGame, setSettings }

  const undo = () =>
    act(() => api.undo(), (what) => (what ? `Undone: ${what}` : 'Nothing to undo'))

  return (
    <Ctx.Provider value={ctx}>
      <div className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
        <nav aria-label="Console sections" className="mx-auto flex max-w-[900px] gap-1 overflow-x-auto px-2 py-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`min-h-[44px] flex-none rounded-full px-4 text-[15px] ${tab === t.id ? 'bg-blue text-white' : 'text-ink hover:bg-card'}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className={`flex items-center justify-between gap-2 px-3 py-1.5 text-[13.5px] ${data.settings.reveal_started_at ? 'bg-gold/30' : visible ? 'bg-pine/15' : 'bg-berry/15'}`}>
          <span>
            {data.settings.reveal_started_at
              ? 'Reveal running on TV and phones'
              : visible
                ? `Players and TV can see scores${data.settings.scores_visibility === 'auto' ? ` (auto: pauses at ${data.settings.hide_when_rounds_left} rounds left)` : ''}`
                : (data.settings.scores_visibility === 'auto' ? `Scores paused: players and TV see the standings from before the last ${data.settings.hide_when_rounds_left} rounds` : 'Scores hidden from players and TV')}
          </span>
          <button
            type="button"
            onClick={undo}
            disabled={busy || !data.lastAction}
            className="min-h-[36px] flex-none rounded-full border border-line bg-card px-3 text-[13.5px] disabled:opacity-40"
            title={data.lastAction ? `Undo: ${data.lastAction.action}` : 'Nothing to undo'}
          >
            ↶ Undo
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-[900px] px-3 pb-24 pt-4">
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-berry/15 px-3 py-2 text-[15px]">
            {error} <button type="button" className="underline" onClick={() => setError('')}>Dismiss</button>
          </p>
        )}
        {tab === 'setup' && <SetupTab />}
        {tab === 'checkin' && <CheckinTab />}
        {tab === 'run' && <RunTab />}
        {tab === 'tasks' && <TasksTab />}
        {tab === 'scores' && <ScoresTab />}
        {tab === 'cards' && <CardsTab />}
        {tab === 'print' && <PrintTab />}
      </main>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        {toast && <p className="rounded-full bg-ink px-4 py-2 text-[14.5px] text-bg shadow-lg">{toast}</p>}
      </div>
    </Ctx.Provider>
  )
}

function friendly(msg: string): string {
  if (/organisers only|permission denied|row-level security/i.test(msg)) return 'Only organisers can do that. Try signing in again.'
  if (/two teams/i.test(msg)) return 'Someone is in two teams. Check the teams and try again.'
  if (/fetch|network/i.test(msg)) return 'No connection. Check the Wi-Fi and try again.'
  return msg
}

/* ── Small shared controls ───────────────────────────────────────────────── */

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="card mb-4 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[24px]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-[44px] w-[64px] flex-none items-center rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-pine' : 'bg-line'}`}
    >
      <span className={`absolute h-[34px] w-[34px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[25px]' : 'translate-x-[5px]'}`} />
    </button>
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full bg-bg p-1">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`min-h-[44px] rounded-full px-4 text-[15px] ${value === o.v ? 'bg-blue text-white' : 'text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
