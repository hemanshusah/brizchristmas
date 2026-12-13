import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useMotionPref } from '../../lib/motionPref'
import type { PodiumPlace, PublicState, PublicTeam } from '../../lib/games/api'
import { ordinal } from '../../lib/games/logic'

/* ── Team colours ────────────────────────────────────────────────────────── */

// Blue, Green, White, Silver, Gold, Red (animals use the same order: Cow, Duck, Cat, Goat, Dog, Sheep)
const SWATCH = [
  { bg: '#2d5bd0', fg: '#ffffff', ring: '#8fb0ff' },
  { bg: '#1f8a5b', fg: '#ffffff', ring: '#7fd6ad' },
  { bg: '#ffffff', fg: '#0b2466', ring: '#cfe0ff' },
  { bg: '#c9d3e6', fg: '#0b2466', ring: '#ffffff' },
  { bg: '#f2c14e', fg: '#3a2a00', ring: '#ffe7a8' },
  { bg: '#d83a4a', fg: '#ffffff', ring: '#ffb0b8' },
]
export const teamSwatch = (index: number) => SWATCH[index % SWATCH.length]

export function TeamChip({ index, label, className = '' }: { index: number; label: string; className?: string }) {
  const s = teamSwatch(index)
  return (
    <span className={`inline-flex items-center rounded-full px-3 font-medium leading-tight ${className}`} style={{ background: s.bg, color: s.fg }}>
      {label}
    </span>
  )
}

/* ── Clock in step with the server ──────────────────────────────────────── */

/** Re-renders every `ms`. */
export function useTick(ms: number) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => set((n) => n + 1), ms)
    return () => window.clearInterval(t)
  }, [ms])
}

/** Server time = local time + offset (from the `now` in the last response). */
export function useServerOffset(state: PublicState | null) {
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    if (state?.now) setOffset(Date.parse(state.now) - Date.now())
  }, [state?.now])
  return offset
}

const STAGE_AT = [0, 4, 8, 12, 20] // seconds after Reveal: drumroll, 3rd, 2nd, 1st, full table

/** Schedules `refresh` just after the next reveal stage starts, so every screen moves on together. */
export function useRevealTimer(state: PublicState | null, offset: number, refresh: () => void) {
  const started = state?.reveal ? Date.parse(state.reveal.started_at) : null
  const stage = state?.reveal?.stage ?? null
  useEffect(() => {
    if (started == null || stage == null || stage >= 4) return
    const next = started + STAGE_AT[stage + 1] * 1000 - (Date.now() + offset) + 150
    const t = window.setTimeout(refresh, Math.max(100, next))
    return () => window.clearTimeout(t)
  }, [started, stage, offset, refresh])
}

/** True for 60 seconds after the organiser confirms new teams. */
export function useFreshTeams(state: PublicState | null, offset: number) {
  useTick(1000)
  if (!state?.teams_shown_at || !state.teams.length) return false
  return Date.now() + offset - Date.parse(state.teams_shown_at) < 60_000
}

/* ── Reveal ──────────────────────────────────────────────────────────────── */

const PLACE_STYLE: Record<number, { label: string; color: string }> = {
  1: { label: '1st place', color: '#f2c14e' },
  2: { label: '2nd place', color: '#dbe4f5' },
  3: { label: '3rd place', color: '#e0a36b' },
}

/** Stages 0–3: drumroll, then 3rd, 2nd and 1st appear (tied players share a place). */
export function RevealStage({ reveal, size = 'tv' }: { reveal: NonNullable<PublicState['reveal']>; size?: 'tv' | 'phone' }) {
  const { motionOn } = useMotionPref()
  const tv = size === 'tv'
  const byPlace = new Map(reveal.podium.map((p) => [p.place, p]))
  const waitingFor = reveal.stage === 0 ? 3 : reveal.stage === 1 ? 2 : reveal.stage === 2 ? 1 : null
  return (
    <div className="flex h-full w-full flex-col items-center justify-center text-center">
      <p className={tv ? 'text-[3.4vh] text-ice' : 'text-[15px] text-ice'}>And the Briz Christmas champions are…</p>
      <div className={`mt-[3vh] flex w-full items-end justify-center ${tv ? 'gap-[2.5vw]' : 'flex-col-reverse items-stretch gap-3'}`}>
        {[2, 1, 3].map((place) => {
          const p = byPlace.get(place)
          return (
            <div key={place} className={tv ? (place === 1 ? 'w-[30vw] order-2' : place === 2 ? 'w-[26vw] order-1' : 'w-[26vw] order-3') : ''}>
              <AnimatePresence>
                {p ? <PodiumCard p={p} tv={tv} /> : waitingFor === place ? <Drumroll key="d" tv={tv} place={place} /> : <div className={tv ? 'h-[20vh]' : 'hidden'} />}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
      {reveal.stage === 3 && motionOn && <Confetti />}
    </div>
  )
}

function PodiumCard({ p, tv }: { p: PodiumPlace; tv: boolean }) {
  const s = PLACE_STYLE[p.place]
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      className={`rounded-[22px] border-2 bg-white/10 ${tv ? 'px-[1.5vw] py-[3vh]' : 'px-4 py-4'}`}
      style={{ borderColor: s.color }}
    >
      <p className={tv ? 'text-[3vh] font-medium' : 'text-[15px] font-medium'} style={{ color: s.color }}>{s.label}</p>
      <div className={tv ? (p.place === 1 ? 'mt-[1vh] text-[6vh] leading-[1.05]' : 'mt-[1vh] text-[4.6vh] leading-[1.05]') : 'mt-1 text-[26px] leading-tight'} style={{ fontFamily: 'var(--font-display)' }}>
        {p.names.map((n) => <div key={n}>{n}</div>)}
      </div>
      <p className={tv ? 'mt-[1.2vh] text-[3vh] text-ice' : 'mt-1 text-[15px] text-ice'}>{p.points} points{p.names.length > 1 ? ' each' : ''}</p>
    </motion.div>
  )
}

function Drumroll({ tv, place }: { tv: boolean; place: number }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={tv ? 'py-[4vh]' : 'py-3'} role="status">
      <p className={tv ? 'text-[3vh] text-ice' : 'text-[15px] text-ice'}>{ordinal(place)} place…</p>
      <div className="mt-[1vh] flex justify-center gap-[0.8vw]" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className={`block rounded-full bg-white ${tv ? 'h-[2.2vh] w-[2.2vh]' : 'h-3 w-3'}`}
            animate={{ y: [0, -14, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.12 }}
          />
        ))}
      </div>
      <p className="sr-only">Drumroll for {ordinal(place)} place</p>
    </motion.div>
  )
}

/** Confetti and snowflakes falling over the whole screen for a few seconds. */
export function Confetti() {
  const parts = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        x: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 2.6 + Math.random() * 2,
        drift: (Math.random() - 0.5) * 30,
        rot: Math.random() * 720 - 360,
        snow: i % 4 === 0,
        color: ['#f2c14e', '#ffffff', '#5b8cff', '#d83a4a', '#1f8a5b', '#cfe0ff'][i % 6],
        size: 8 + Math.random() * 10,
      })),
    [],
  )
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block leading-none"
          style={{ left: `${p.x}%`, color: p.color, fontSize: p.size * 1.6, width: p.snow ? undefined : p.size, height: p.snow ? undefined : p.size * 0.5, background: p.snow ? undefined : p.color, borderRadius: 2 }}
          initial={{ y: '-5vh', x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', x: `${p.drift}vw`, rotate: p.rot, opacity: [1, 1, 0.8] }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'easeIn' }}
        >
          {p.snow ? '❄' : null}
        </motion.span>
      ))}
    </div>,
    document.body,
  )
}

/* ── Small shared bits ───────────────────────────────────────────────────── */

export const HIDDEN_MESSAGE = 'Scores are hidden for the final two rounds. Everything to play for!'

export function roundLabel(s: PublicState): string | null {
  const c = s.current
  if (!c) return null
  const what = c.status === 'live' ? 'Now playing' : 'Up next'
  const n = c.scored ? ` · Round ${c.number} of ${s.rounds_total}` : ''
  return `${what}: ${c.name}${n}`
}

export function TeamsGrid({ teams, size }: { teams: PublicTeam[]; size: 'tv-big' | 'tv-side' | 'phone' }) {
  const big = size === 'tv-big'
  const side = size === 'tv-side'
  return (
    <div className={big ? 'grid w-full gap-[1.6vw]' : side ? 'grid gap-[1.4vh]' : 'grid gap-3'}
      style={big ? { gridTemplateColumns: `repeat(${Math.min(teams.length, teams.length > 4 ? 3 : teams.length)}, minmax(0, 1fr))` } : undefined}>
      {teams.map((t) => {
        const s = teamSwatch(t.index)
        return (
          <div key={t.index} className={big ? 'rounded-[20px] bg-white/10 px-[1.4vw] py-[2vh]' : side ? 'rounded-[14px] bg-white/8 px-[0.9vw] py-[1vh]' : 'rounded-2xl bg-white/10 px-4 py-3'}
            style={{ borderLeft: `${big ? 12 : 8}px solid ${s.bg}` }}>
            <p className={big ? 'text-[4vh] font-medium' : side ? 'text-[2.4vh] font-medium' : 'text-[17px] font-medium'}>{t.label}</p>
            <p className={big ? 'mt-[0.6vh] text-[3vh] leading-snug text-white/90' : side ? 'text-[2vh] leading-snug text-white/80' : 'text-[15px] leading-snug text-white/85'}>
              {t.members.join(', ') || '—'}
            </p>
          </div>
        )
      })}
    </div>
  )
}
