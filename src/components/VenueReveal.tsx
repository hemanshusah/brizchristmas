import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import type { EventSettings } from '../lib/types'
import { CONTENT } from '../content'
import { useMotionPref } from '../lib/motionPref'

const KEY = 'briz.venueSeen'
const sig = (ev: EventSettings) => `${ev.venue_name}|${ev.venue_area}|${ev.venue_map_url}`
const readSeen = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
const writeSeen = (v: string) => {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    /* private mode */
  }
}

/** Venue fact. The first time a visitor sees a venue, a ribbon unties and the venue card slides out. */
export function VenueReveal({ event }: { event: EventSettings }) {
  const { motionOn } = useMotionPref()
  const has = Boolean(event.venue_name)
  const key = has ? sig(event) : null
  // Decide during render, so the venue never flashes before the ribbon plays.
  const [revealKey] = useState(() => (key && motionOn && readSeen() !== key ? key : null))
  const [lateKey, setLateKey] = useState<string | null>(null) // venue arrived live via Realtime
  const [ribbon, setRibbon] = useState(Boolean(revealKey))

  useEffect(() => {
    if (!key || readSeen() === key) return
    writeSeen(key)
    if (motionOn && key !== revealKey) {
      setLateKey(key)
      setRibbon(true)
    }
  }, [key, motionOn, revealKey])

  useEffect(() => {
    if (!ribbon) return
    const id = window.setTimeout(() => setRibbon(false), 950)
    return () => window.clearTimeout(id)
  }, [ribbon])

  const unseen = key != null && motionOn && readSeen() !== key // venue changed since last render
  const animating = key != null && (unseen || key === revealKey || key === lateKey)

  if (!has) return <span>{CONTENT.venuePending}</span>

  return (
    <span className="relative block">
      <AnimatePresence>
        {(ribbon || unseen) && (
          <motion.span key="ribbon" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" exit={{ opacity: 0 }}>
            <motion.span className="absolute left-0 top-1/2 h-3 w-1/2 -translate-y-1/2 rounded-l bg-berry" initial={{ x: 0 }} animate={{ x: '-110%', rotate: -8, opacity: 0 }} transition={{ delay: 0.35, duration: 0.5 }} />
            <motion.span className="absolute right-0 top-1/2 h-3 w-1/2 -translate-y-1/2 rounded-r bg-berry" initial={{ x: 0 }} animate={{ x: '110%', rotate: 8, opacity: 0 }} transition={{ delay: 0.35, duration: 0.5 }} />
            <motion.svg viewBox="0 0 40 24" className="relative h-8 w-12" initial={{ scale: 1, rotate: 0 }} animate={{ scale: [1, 1.2, 0], rotate: [0, -12, 40] }} transition={{ duration: 0.6 }}>
              <path d="M20 12 C10 0 2 4 4 12 C2 20 10 24 20 12 C30 24 38 20 36 12 C38 4 30 0 20 12 Z" fill="#d83a4a" />
              <circle cx="20" cy="12" r="3.5" fill="#b8283a" />
            </motion.svg>
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span
        key={key}
        className="block"
        initial={animating ? { opacity: 0, x: -16 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: animating ? 0.6 : 0, type: 'spring', stiffness: 220, damping: 22 }}
      >
        <span className="block">{event.venue_name}</span>
        {event.venue_area && <span className="block">{event.venue_area}</span>}
        {event.venue_map_url && (
          <a className="mt-0.5 inline-block font-medium text-white underline decoration-ice/60 underline-offset-4 hover:decoration-white" href={event.venue_map_url} target="_blank" rel="noopener noreferrer">
            Open in Google Maps
          </a>
        )}
      </motion.span>
    </span>
  )
}
