import { useCallback, useEffect, useState } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { loadPublic, watchGames, type BoardEntry, type PublicState } from '../../lib/games/api'
import { Snow } from '../../components/Snow'
import {
  Confetti, HIDDEN_MESSAGE, RevealStage, TeamsGrid, roundLabel, useFreshTeams, useRevealTimer, useServerOffset,
} from '../../components/games/ui'
import { useMotionPref } from '../../lib/motionPref'

/** TV leaderboard: /scores. Public, read-only, built for 1920×1080 at five metres. */
export default function Scores() {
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
    document.title = 'Scores · Briz Christmas'
    if (!supabase) return
    refresh()
    return watchGames(supabase, refresh, setLive)
  }, [refresh])

  const offset = useServerOffset(state)
  useRevealTimer(state, offset, refresh)
  const freshTeams = useFreshTeams(state, offset)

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
