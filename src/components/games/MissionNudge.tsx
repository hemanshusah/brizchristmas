import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'

const KEY = 'briz.games.nudge'
const FIRST_DELAY = 5000 // after the page opens
const AGAIN_AFTER = 12 * 60 * 1000 // after "Later"
const ROUND_GAP = 3 * 60 * 1000 // a new round brings it back, but not within 3 minutes of "Later"

const lastLater = () => Number(localStorage.getItem(KEY) || 0)

/**
 * A gentle reminder, for players whose secret mission isn't done yet: a card that slides up
 * from the bottom with a wobbling wax seal. "Open it" opens the mission; "Later" hides it
 * for 12 minutes (or until the next round starts).
 */
export function MissionNudge({ active, name, roundKey, onOpen }: { active: boolean; name: string; roundKey: number | null; onOpen: () => void }) {
  const [show, setShow] = useState(false)

  // first appearance, and again every so often after "Later"
  useEffect(() => {
    if (!active) { setShow(false); return }
    const due = () => Date.now() - lastLater() > AGAIN_AFTER
    const first = window.setTimeout(() => due() && setShow(true), FIRST_DELAY)
    const tick = window.setInterval(() => due() && setShow(true), 30_000)
    return () => { window.clearTimeout(first); window.clearInterval(tick) }
  }, [active])

  // a new round is a good moment for a reminder
  useEffect(() => {
    if (!active || roundKey == null) return
    if (Date.now() - lastLater() > ROUND_GAP && lastLater() > 0) setShow(true)
  }, [roundKey, active])

  const later = () => { localStorage.setItem(KEY, String(Date.now())); setShow(false) }
  const open = () => { localStorage.setItem(KEY, String(Date.now())); setShow(false); onOpen() }

  // Rendered at the top of the page so it covers the games tab bar.
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {show && (
          <motion.div role="dialog" aria-live="polite" aria-label="Secret mission reminder"
            className="fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(12px,env(safe-area-inset-bottom))]"
            initial={{ y: '120%' }} animate={{ y: 0 }} exit={{ y: '130%' }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
            <div className="paper relative mx-auto max-w-[460px] overflow-hidden rounded-[22px] p-4 pr-5 shadow-[0_24px_60px_-12px_rgba(0,0,0,.7)]">
              {/* gold shimmer running along the top edge */}
              <motion.span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,transparent,#f3cd62,transparent)]"
                initial={{ x: '-100%' }} animate={{ x: '100%' }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />
              <div className="flex items-start gap-3.5">
                <motion.span aria-hidden="true"
                  className="relative mt-0.5 flex h-[52px] w-[52px] flex-none items-center justify-center rounded-full font-display text-[24px] italic text-[#ffd6db]"
                  style={{ background: 'radial-gradient(circle at 35% 30%, #e85a6a, #a8202f 70%)', boxShadow: '0 4px 10px rgba(120,20,30,.45)' }}
                  animate={{ rotate: [0, -12, 10, -6, 0], scale: [1, 1.08, 1] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.2 }}>
                  B
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="absolute text-[12px] not-italic text-gold"
                      style={{ top: [-6, 4, 38][i], left: [40, -8, 44][i] }}
                      animate={{ opacity: [0, 1, 0], scale: [0.4, 1.1, 0.4] }} transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.5 }}>✦</motion.span>
                  ))}
                </motion.span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] uppercase tracking-[.22em] text-[#8a6a1c]">Psst, {name}…</p>
                  <p className="font-display mt-0.5 text-[22px] leading-tight text-[#1b2440]">Your secret mission is still waiting</p>
                  <p className="mt-1 text-[14px] text-[#5b6580]">Pull it off before the reveal for bonus points, more if a teammate films it.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={open} className="btn btn-primary btn-sm !min-h-[44px] flex-1">Open my mission</button>
                    <button type="button" onClick={later} className="btn btn-sm !min-h-[44px] text-[#1747b8]">Later</button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  )
}
