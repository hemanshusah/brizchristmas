import { useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react'
import type { BoardEntry } from '../../lib/games/api'
import { CountUp, initials, teamSwatch, useGains } from './decor'

/*
  The phone leaderboard on /me: a small podium of glass medallions, then everyone else as
  rows with a gold bar for how close they are to the leader. Rows glide to their new place
  when ranks change, points count up, and a "+3" pops on whoever just scored.
  Your own row is gilded and always shown, even when the list is folded.
*/

const MEDAL = {
  1: { face: 'radial-gradient(circle at 32% 28%, #fff6cf 0%, #f3cd62 34%, #c9921f 72%, #8a5e0c 100%)', ink: '#4a3000', ring: '#f6d77a' },
  2: { face: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #dfe6f3 36%, #a9b5cc 74%, #6d7891 100%)', ink: '#26324f', ring: '#e4eaf6' },
  3: { face: 'radial-gradient(circle at 32% 28%, #ffe2c7 0%, #e3a06a 36%, #b46a32 74%, #6f3a14 100%)', ink: '#3c1a04', ring: '#f0b689' },
} as const

const FOLD = 10
const spring = { type: 'spring', stiffness: 260, damping: 26 } as const

function hue(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return teamSwatch(h % 6)
}

export function Standings({ rows, me, final, paused = 0 }: { rows: BoardEntry[]; me: string; final?: boolean; paused?: number }) {
  const [all, setAll] = useState(false)
  const gains = useGains(rows)
  const leader = Math.max(1, ...rows.map((r) => r.points))

  // podium = the first three distinct ranks among people who have scored
  const { podium, rest } = useMemo(() => {
    const ranks = [...new Set(rows.filter((r) => r.points > 0).map((r) => r.rank))].sort((a, b) => a - b).slice(0, 3)
    return {
      podium: ranks.map((rank, i) => ({ place: (i + 1) as 1 | 2 | 3, people: rows.filter((r) => r.rank === rank) })),
      rest: rows.filter((r) => !ranks.includes(r.rank)),
    }
  }, [rows])

  const mine = rest.findIndex((r) => r.name === me)
  const folded = !all && rest.length > FOLD
  const shown = folded ? rest.slice(0, FOLD) : rest
  const tail = folded && mine >= FOLD ? rest[mine] : null

  return (
    <MotionConfig reducedMotion="user">
      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-[26px] italic leading-none">{final ? 'Final standings' : paused ? 'Standings so far' : 'The standings'}</h2>
          <span className="flex items-center gap-1.5 text-[12px] uppercase tracking-[.18em] text-ice">
            {!final && !paused && <span className="pulse-glow inline-block h-1.5 w-1.5 rounded-full bg-berry" />}
            {final ? `${rows.length} players` : paused ? <span className="text-gold">❚❚ Paused</span> : 'Live'}
          </span>
        </div>

        <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02))] p-3 shadow-[0_20px_50px_-20px_rgba(0,0,0,.6)]">
          {/* soft spotlight behind the podium */}
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(243,205,98,.28),transparent)]" />

          {paused > 0 && (
            <p className="relative mb-2 text-center text-[13px] text-ice">Before the final {paused === 1 ? 'round' : `${paused} rounds`}. Can you close the gap?</p>
          )}
          <Podium podium={podium} me={me} gains={gains} />

          <LayoutGroup>
            <ol className="relative mt-3 grid gap-1.5">
              <AnimatePresence initial={false}>
                {shown.map((r, i) => <Row key={r.name} r={r} me={me} leader={leader} gain={gains[r.name]} i={i} />)}
                {tail && (
                  <motion.li key="gap" layout className="py-0.5 text-center text-[14px] tracking-[.5em] text-ice/60" aria-hidden="true">···</motion.li>
                )}
                {tail && <Row key={tail.name} r={tail} me={me} leader={leader} gain={gains[tail.name]} i={0} />}
              </AnimatePresence>
            </ol>
          </LayoutGroup>

          {rest.length > FOLD && (
            <button type="button" onClick={() => setAll(!all)}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-[14px] text-ice transition hover:bg-white/5">
              {all ? 'Show fewer' : `Show all ${rows.length} players`}
              <motion.span animate={{ rotate: all ? 180 : 0 }} aria-hidden="true">⌄</motion.span>
            </button>
          )}
        </div>
      </section>
    </MotionConfig>
  )
}

function Podium({ podium, me, gains }: { podium: { place: 1 | 2 | 3; people: BoardEntry[] }[]; me: string; gains: Record<string, number> }) {
  if (!podium.length) return null
  const order = [podium[1], podium[0], podium[2]]
  return (
    <div className="relative grid grid-cols-3 items-end gap-2 pt-2">
      {order.map((g, slot) => {
        if (!g) return <div key={slot} />
        const m = MEDAL[g.place]
        const big = g.place === 1
        const size = big ? 76 : 60
        const lead = g.people[0]
        const isMe = g.people.some((p) => p.name === me)
        return (
          <motion.div key={g.place} className="flex flex-col items-center text-center"
            initial={{ opacity: 0, y: 24, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ...spring, delay: g.place === 1 ? 0.25 : g.place === 2 ? 0.1 : 0.4 }}>
            {big && (
              <motion.svg viewBox="0 0 24 14" className="mb-0.5 h-4 w-7" aria-hidden="true"
                animate={{ y: [0, -2, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
                <path d="M2 13 L1 3 L7 8 L12 1 L17 8 L23 3 L22 13 Z" fill="#f3cd62" stroke="#a87a17" strokeWidth=".8" strokeLinejoin="round" />
              </motion.svg>
            )}
            <div className="relative" style={{ width: size, height: size }}>
              <span className="absolute inset-0 rounded-full" style={{ background: m.face, boxShadow: `0 0 0 2px ${m.ring}55, 0 10px 24px -8px rgba(0,0,0,.7), inset 0 -4px 8px rgba(0,0,0,.25)` }} />
              {/* a slow glint sweeping across the medal */}
              <span className="absolute inset-0 overflow-hidden rounded-full" aria-hidden="true">
                <motion.span className="absolute -inset-y-2 w-1/3 bg-[linear-gradient(100deg,transparent,rgba(255,255,255,.65),transparent)]"
                  initial={{ x: '-120%' }} animate={{ x: '320%' }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 3.5 + g.place, ease: 'easeInOut' }} />
              </span>
              <span className="font-display absolute inset-0 flex items-center justify-center leading-none" style={{ color: m.ink, fontSize: big ? 38 : 30 }}>{g.place}</span>
              {isMe && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-gold px-1.5 text-[10px] font-semibold tracking-[.14em] text-[#3a2a00]">YOU</span>}
            </div>
            <div className="mt-2 w-full min-w-0">
              {g.people.slice(0, 2).map((p) => (
                <p key={p.name} className={`font-display truncate leading-[1.1] ${p.name === me ? 'text-gold' : ''}`} style={{ fontSize: big ? 19 : 16 }}>{p.name}</p>
              ))}
              {g.people.length > 2 && <p className="text-[11.5px] text-ice">+{g.people.length - 2} more</p>}
              <p className="mt-0.5 text-[13px] tabular-nums text-ice">
                <CountUp value={lead.points} /> pts
                <AnimatePresence>
                  {gains[lead.name] && (
                    <motion.span key="g" className="ml-1 inline-block font-medium text-gold"
                      initial={{ opacity: 0, y: 6, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}>
                      +{gains[lead.name]}
                    </motion.span>
                  )}
                </AnimatePresence>
              </p>
            </div>
            {/* plinth */}
            <motion.div className="mt-2 w-full rounded-t-xl border-x border-t border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.02))]"
              initial={{ height: 0 }} animate={{ height: big ? 34 : g.place === 2 ? 22 : 14 }} transition={{ ...spring, delay: 0.2 }} />
          </motion.div>
        )
      })}
    </div>
  )
}

function Row({ r, me, leader, gain, i }: { r: BoardEntry; me: string; leader: number; gain?: number; i: number }) {
  const isMe = r.name === me
  const sw = hue(r.name)
  return (
    <motion.li layout="position" transition={spring}
      initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0, transition: { ...spring, delay: Math.min(i, 12) * 0.035 } }}
      exit={{ opacity: 0, height: 0 }}
      className={`relative flex min-h-[52px] items-center gap-3 overflow-hidden rounded-2xl px-3 ${
        isMe ? 'bg-[linear-gradient(90deg,rgba(243,205,98,.22),rgba(243,205,98,.06))] ring-1 ring-gold/70 shadow-[0_0_24px_-6px_rgba(243,205,98,.55)]' : 'bg-white/[.04]'}`}>
      {/* how close to the leader, as a faint fill behind the row */}
      <motion.span aria-hidden="true" className={`absolute inset-y-0 left-0 ${isMe ? 'bg-gold/10' : 'bg-white/[.04]'}`}
        initial={{ width: 0 }} animate={{ width: `${(r.points / leader) * 100}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      <span className="font-display relative w-7 flex-none text-right text-[20px] tabular-nums text-ice">{r.tied ? <span className="text-[13px] opacity-70">=</span> : null}{r.rank}</span>
      <span className="relative flex h-8 w-8 flex-none items-center justify-center rounded-full text-[11.5px] font-semibold" style={{ background: sw.bg, color: sw.fg }}>
        {initials(r.name)}
      </span>
      <span className={`relative min-w-0 flex-1 truncate text-[16px] ${isMe ? 'font-medium text-white' : ''} ${r.left_early ? 'text-ice/70' : ''}`}>
        {r.name}
        {isMe && <span className="ml-2 rounded-full bg-gold px-1.5 py-px align-middle text-[10px] font-semibold tracking-[.14em] text-[#3a2a00]">YOU</span>}
      </span>
      <AnimatePresence>
        {gain && (
          <motion.span key="g" className="relative flex-none text-[13px] font-semibold text-gold"
            initial={{ opacity: 0, y: 8, scale: 0.5 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}>
            +{gain}
          </motion.span>
        )}
      </AnimatePresence>
      <span className="font-display relative flex-none text-[21px] tabular-nums"><CountUp value={r.points} /></span>
    </motion.li>
  )
}
