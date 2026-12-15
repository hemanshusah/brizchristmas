import { MotionConfig, motion } from 'motion/react'
import type { RoundLine } from '../../lib/games/logic'
import { CountUp, teamSwatch } from './decor'

const PLACE = {
  1: { label: '1st', bg: 'radial-gradient(circle at 32% 28%, #fff6cf, #f3cd62 40%, #b5841c)', ink: '#4a3000' },
  2: { label: '2nd', bg: 'radial-gradient(circle at 32% 28%, #ffffff, #dfe6f3 40%, #8f9bb3)', ink: '#26324f' },
  3: { label: '3rd', bg: 'radial-gradient(circle at 32% 28%, #ffe2c7, #e3a06a 40%, #94531f)', ink: '#3c1a04' },
} as const

/**
 * "How you scored": one line per finished round (team, place, points), the secret mission,
 * and the total. Bars grow to show which rounds earned the most.
 */
export function MyRounds({ rounds, taskPoints, total, sealed = 0 }: { rounds: RoundLine[]; taskPoints: number; total: number; sealed?: number }) {
  if (!rounds.length && !taskPoints) return null
  const best = Math.max(1, ...rounds.map((r) => r.points), taskPoints)
  return (
    <MotionConfig reducedMotion="user">
      <section className="mt-6">
        <h2 className="font-display mb-2.5 text-[26px] italic">How you scored</h2>
        <ol className="overflow-hidden rounded-[22px] border border-white/10 bg-white/[.05]">
          {rounds.map((r, i) => {
            const medal = r.place && r.place <= 3 ? PLACE[r.place as 1 | 2 | 3] : null
            const sw = r.team_index != null ? teamSwatch(r.team_index) : null
            return (
              <motion.li key={`${i}-${r.game}`} className="relative flex min-h-[58px] items-center gap-3 border-b border-white/[.07] px-4 py-2"
                initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-20px' }}
                transition={{ delay: i * 0.07, type: 'spring', stiffness: 240, damping: 24 }}>
                <motion.span aria-hidden="true" className="absolute inset-y-0 left-0 bg-gold/[.08]"
                  initial={{ width: 0 }} whileInView={{ width: `${(r.points / best) * 100}%` }} viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                <span className="font-display relative w-5 flex-none text-[15px] text-ice">{i + 1}</span>
                <span className="relative min-w-0 flex-1">
                  <span className="block truncate text-[16px]">{r.game}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-ice">
                    {sw ? (
                      <><span className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-white/30" style={{ background: sw.bg }} />Team {r.team}</>
                    ) : 'Sat this one out'}
                  </span>
                </span>
                {medal ? (
                  <span className="relative flex h-9 w-9 flex-none items-center justify-center rounded-full text-[11.5px] font-semibold shadow-[0_4px_10px_-4px_rgba(0,0,0,.6)]"
                    style={{ background: medal.bg, color: medal.ink }}>{medal.label}</span>
                ) : (
                  <span className="relative w-9 flex-none text-center text-[12px] text-ice/70">{sw ? 'no place' : ''}</span>
                )}
                <span className={`font-display relative w-10 flex-none text-right text-[22px] tabular-nums ${r.points ? 'text-gold' : 'text-ice/60'}`}>
                  {r.points ? `+${r.points}` : '0'}
                </span>
              </motion.li>
            )
          })}
          {sealed > 0 && (
            <motion.li className="relative flex min-h-[58px] items-center gap-3 border-b border-white/[.07] bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.03)_0_8px,transparent_8px_16px)] px-4 py-2"
              initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: rounds.length * 0.07 }}>
              <span aria-hidden="true" className="relative w-5 flex-none text-[14px] text-gold">❚❚</span>
              <span className="relative min-w-0 flex-1">
                <span className="block text-[16px]">Final {sealed === 1 ? 'round' : `${sealed} rounds`}</span>
                <span className="mt-0.5 block text-[12.5px] text-ice">Sealed until the reveal</span>
              </span>
              <span className="font-display relative w-10 flex-none text-right text-[22px] text-gold">?</span>
            </motion.li>
          )}
          {taskPoints > 0 && (
            <motion.li className="relative flex min-h-[58px] items-center gap-3 border-b border-white/[.07] px-4 py-2"
              initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: rounds.length * 0.07 }}>
              <span className="font-display relative w-5 flex-none text-[15px] text-gold">✦</span>
              <span className="relative flex-1 text-[16px]">Secret mission</span>
              <span className="font-display relative w-10 flex-none text-right text-[22px] tabular-nums text-gold">+{taskPoints}</span>
            </motion.li>
          )}
          <li className="flex items-center justify-between bg-[linear-gradient(90deg,rgba(243,205,98,.18),rgba(243,205,98,.04))] px-4 py-3">
            <span className="text-[12.5px] uppercase tracking-[.2em] text-ice">{sealed ? 'Total so far' : 'Total'}</span>
            <span className="font-display text-[28px] tabular-nums text-white"><CountUp value={total} /> <span className="text-[16px] italic text-ice">pts</span></span>
          </li>
        </ol>
      </section>
    </MotionConfig>
  )
}
