import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { eventPhase, now } from '../lib/time'

function Digit({ d }: { d: string }) {
  return (
    <span className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden text-center">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={d}
          className="absolute inset-0"
          initial={{ y: '-100%', opacity: 0, rotateX: 80 }}
          animate={{ y: '0%', opacity: 1, rotateX: 0 }}
          exit={{ y: '100%', opacity: 0, rotateX: -80 }}
          transition={{ type: 'spring', duration: 0.3, bounce: 0.25 }}
        >
          {d}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Unit({ value, label }: { value: number; label: string }) {
  const s = String(value).padStart(2, '0')
  return (
    <div className="flex min-w-[4.6rem] flex-col items-center rounded-2xl bg-blue-deep/90 px-3 py-2 text-white shadow-inner sm:min-w-[5.5rem]">
      <span className="font-display text-4xl font-normal tabular-nums sm:text-5xl" aria-hidden="true">
        {s.split('').map((c, i) => <Digit key={i} d={c} />)}
      </span>
      <span className="text-[13px] uppercase tracking-wider text-ice">{label}</span>
    </div>
  )
}

export function Countdown({ startsAt }: { startsAt: string }) {
  const [t, setT] = useState(() => now())
  useEffect(() => {
    const id = window.setInterval(() => setT(now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const phase = eventPhase(startsAt, t)
  if (phase === 'party-day') {
    return (
      <motion.p
        className="font-display text-4xl font-normal italic text-blue sm:text-5xl dark:text-ice"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 15 }}
      >
        Tonight!
      </motion.p>
    )
  }
  if (phase === 'after') return null

  const ms = Math.max(0, new Date(startsAt).getTime() - t.getTime())
  const mins = Math.floor(ms / 60000)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const minutes = mins % 60
  return (
    <div>
      <p className="sr-only">
        {days} days, {hours} hours and {minutes} minutes to go
      </p>
      <div className="flex gap-2 sm:gap-3" style={{ perspective: 400 }}>
        <Unit value={days} label={days === 1 ? 'day' : 'days'} />
        <Unit value={hours} label={hours === 1 ? 'hour' : 'hours'} />
        <Unit value={minutes} label="min" />
      </div>
    </div>
  )
}
