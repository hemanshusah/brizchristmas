import { useCallback, useEffect, useState } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { loadPublic, watchGames, type BoardEntry, type PublicState } from '../../lib/games/api'
import { Snow } from '../../components/Snow'
import {
  Confetti, HIDDEN_MESSAGE, RevealStage, TeamsGrid, roundLabel, useFreshTeams, useRevealTimer, useServerOffset,
} from '../../components/games/ui'
import { useMotionPref } from '../../lib/motionPref'

/** Wide landscape screens get the TV layout; phones and portrait screens get a scrolling one. */
function useWide() {
  const q = '(min-width: 900px) and (orientation: landscape)'
  const [wide, setWide] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/**
 * Public, view-only games board: /games (and /scores for the TV).
 * Built for 1920×1080 at five metres; on phones it becomes a scrolling page.
 */
export default function Scores() {
  const wide = useWide()
  const [state, setState] = useState<PublicState | null>(null)
  const [live, setLive] = useState(true)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    if (!supabase) return
    try {
      setState(await loadPublic(supabase))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    document.title = 'Games · Briz Christmas'
    if (!supabase) return
    refresh()
    return watchGames(supabase, refresh, setLive)
  }, [refresh])

  const offset = useServerOffset(state)
  useRevealTimer(state, offset, refresh)
  const freshTeams = useFreshTeams(state, offset)

  if (!wide) return <Narrow state={state} failed={failed} live={live} freshTeams={freshTeams} />

  return (
    <div className="hero-sky relative h-screen w-screen overflow-hidden text-white">
      <Snow />
      <div className="relative z-[2] flex h-full flex-col px-[3vw] py-[3vh]">
        <header className="flex items-baseline justify-between gap-[2vw]">
          <h1 className="text-[6vh] leading-none">Briz Christmas Games</h1>
          {state && <p className="truncate text-right text-[3.4vh] text-ice">{roundLabel(state) ?? 'That’s a wrap!'}</p>}
        </header>

        <main className="mt-[3vh] min-h-0 flex-1">
          {!supabase ? (
            <Centered>Scores aren’t connected yet.</Centered>
          ) : !state ? (
            <Centered>{failed ? 'Can’t reach the scores. Retrying…' : 'Loading…'}</Centered>
          ) : state.reveal && state.reveal.stage < 4 ? (
            <RevealStage reveal={state.reveal} />
          ) : freshTeams ? (
            <section className="flex h-full flex-col">
              <h2 className="text-[5vh]">Your new teams</h2>
              <div className="mt-[2.5vh] min-h-0 flex-1">
                <TeamsGrid teams={state.teams} size="tv-big" />
              </div>
            </section>
          ) : state.board ? (
            <div className="flex h-full gap-[2.5vw]">
              <section className="min-w-0 flex-[1.7]">
                {state.reveal?.stage === 4 && <h2 className="mb-[1.5vh] text-[4.4vh]">Final standings</h2>}
                <Board rows={state.board} />
              </section>
              {state.teams.length > 0 && !state.reveal && (
                <aside className="min-w-0 flex-1">
                  <h2 className="mb-[1.5vh] text-[3.4vh] text-ice">Teams</h2>
                  <TeamsGrid teams={state.teams} size="tv-side" />
                </aside>
              )}
            </div>
          ) : state.top5 ? (
            <section className="flex h-full flex-col items-center justify-center text-center">
              <h2 className="text-[5vh] text-ice">Half-time top five</h2>
              <ol className="mt-[3vh] space-y-[1.4vh]">
                {state.top5.map((n, i) => (
                  <motion.li key={n} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }}
                    className="text-[6vh] leading-tight" style={{ fontFamily: 'var(--font-display)' }}>{n}</motion.li>
                ))}
              </ol>
              <p className="mt-[3vh] text-[2.8vh] text-ice">In no particular order of points. Keep going!</p>
            </section>
          ) : (
            <section className="flex h-full flex-col">
              <div className="flex flex-col items-center justify-center py-[4vh] text-center">
                <p className="max-w-[70vw] text-[5.4vh] leading-tight" style={{ fontFamily: 'var(--font-display)' }}>{HIDDEN_MESSAGE}</p>
              </div>
              {state.teams.length > 0 && <TeamsGrid teams={state.teams} size="tv-big" />}
            </section>
          )}
        </main>
      </div>
      {state?.reveal?.stage === 4 && <FinalConfetti />}
      {(!live || failed) && state && (
        <p className="absolute bottom-[1.5vh] right-[2vw] z-[3] text-[1.8vh] text-ice/80" role="status">Reconnecting…</p>
      )}
    </div>
  )
}

/** Phone layout: same information, normal type sizes, scrolls. */
function Narrow({ state, failed, live, freshTeams }: { state: PublicState | null; failed: boolean; live: boolean; freshTeams: boolean }) {
  return (
    <div className="hero-sky relative min-h-screen overflow-x-hidden text-white">
      <Snow />
      <div className="relative z-[2] mx-auto max-w-[560px] px-4 pb-10 pt-5">
        <h1 className="text-[34px] leading-tight">Briz Christmas Games</h1>
        {state && <p className="mt-1 text-ice">{roundLabel(state) ?? 'That’s a wrap!'}</p>}
        {!supabase ? (
          <p className="mt-6">Scores aren’t connected yet.</p>
        ) : !state ? (
          <p className="mt-6 text-ice">{failed ? 'Can’t reach the scores. Retrying…' : 'Loading…'}</p>
        ) : state.reveal && state.reveal.stage < 4 ? (
          <section className="mt-6 rounded-[22px] bg-white/10 p-4"><RevealStage reveal={state.reveal} size="phone" /></section>
        ) : (
          <>
            {freshTeams && state.teams.length > 0 && (
              <section className="mt-5">
                <h2 className="text-[24px]">Your new teams</h2>
                <div className="mt-2"><TeamsGrid teams={state.teams} size="phone" /></div>
              </section>
            )}
            <section className="mt-5 rounded-[22px] bg-white/10 p-4">
              {state.board ? (
                <>
                  <h2 className="text-[24px]">{state.reveal?.stage === 4 ? 'Final standings' : 'Leaderboard'}</h2>
                  {state.board.length === 0 ? (
                    <p className="mt-2 text-ice">No scores yet. The first round is coming up!</p>
                  ) : (
                    <LayoutGroup>
                      <ol className="mt-2">
                        {state.board.map((r) => (
                          <motion.li layout="position" key={r.name} className="flex min-h-[40px] items-center gap-3 border-b border-white/15 text-[17px]">
                            <span className={`w-9 flex-none tabular-nums ${r.rank <= 3 ? 'text-gold' : 'text-ice'}`}>{r.rank}{r.tied ? '=' : ''}</span>
                            <span className="min-w-0 flex-1 truncate">{r.name}</span>
                            {r.tied && <span className="rounded-full bg-white/15 px-2 text-[11px] tracking-wide">TIED</span>}
                            <span className="w-9 flex-none text-right font-medium tabular-nums">{r.points}</span>
                          </motion.li>
                        ))}
                      </ol>
                    </LayoutGroup>
                  )}
                </>
              ) : state.top5 ? (
                <>
                  <h2 className="text-[24px]">Half-time top five</h2>
                  <ol className="mt-2 space-y-1 text-[19px]">{state.top5.map((n) => <li key={n}>{n}</li>)}</ol>
                  <p className="mt-2 text-[14px] text-ice">In no particular order of points.</p>
                </>
              ) : (
                <p className="text-[22px] leading-snug" style={{ fontFamily: 'var(--font-display)' }}>{HIDDEN_MESSAGE}</p>
              )}
            </section>
            {!freshTeams && state.teams.length > 0 && !state.reveal && (
              <section className="mt-5">
                <h2 className="text-[24px]">Teams</h2>
                <div className="mt-2"><TeamsGrid teams={state.teams} size="phone" /></div>
              </section>
            )}
            <p className="mt-6 text-center text-[14px] text-ice/85">Playing? <a href={`${import.meta.env.BASE_URL}me`} className="underline">Open your own score and secret mission</a></p>
          </>
        )}
      </div>
      {state?.reveal?.stage === 4 && <FinalConfetti />}
      {(!live || failed) && state && <p className="fixed bottom-3 right-3 z-[3] text-[13px] text-ice/80" role="status">Reconnecting…</p>}
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full items-center justify-center text-[4vh] text-ice">{children}</div>
}

/** Confetti once when the final table appears. */
function FinalConfetti() {
  const { motionOn } = useMotionPref()
  const [on, setOn] = useState(true)
  useEffect(() => {
    const t = window.setTimeout(() => setOn(false), 6000)
    return () => window.clearTimeout(t)
  }, [])
  return on && motionOn ? <Confetti /> : null
}

/** Leaderboard: one column up to 12 players, two columns beyond. Rows glide when ranks change. */
function Board({ rows }: { rows: BoardEntry[] }) {
  const cols = rows.length > 12 ? 2 : 1
  const perCol = Math.ceil(rows.length / cols)
  const rowH = Math.min(7, 82 / Math.max(perCol, 1)) // vh
  return (
    <LayoutGroup>
      <ol className="grid h-full gap-x-[2vw]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${perCol}, ${rowH}vh)`, gridAutoFlow: 'column' }}>
        {rows.map((r) => (
          <motion.li
            layout="position"
            key={r.name}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className="flex min-w-0 items-center gap-[1vw] border-b border-white/15"
            style={{ fontSize: `${rowH * 0.55}vh` }}
          >
            <span className={`w-[3.2em] flex-none tabular-nums ${r.rank <= 3 ? 'text-gold' : 'text-ice'}`}>
              {r.rank}{r.tied ? '=' : ''}
            </span>
            <span className="min-w-0 flex-1 truncate">{r.name}{r.left_early ? <span className="text-ice/70"> ·</span> : null}</span>
            {r.tied && <span className="rounded-full bg-white/15 px-[0.6em] text-[0.5em] tracking-wide">TIED</span>}
            <span className="w-[2.6em] flex-none text-right font-medium tabular-nums">{r.points}</span>
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  )
}
