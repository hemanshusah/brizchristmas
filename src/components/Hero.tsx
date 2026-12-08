import { motion, type Variants } from 'motion/react'
import { useEffect, useState } from 'react'
import { CONTENT } from '../content'
import type { EventSettings } from '../lib/types'
import { formatLongDate, formatShortDate, formatTime, type Phase } from '../lib/time'
import { useMotionPref } from '../lib/motionPref'
import { StringLights } from './StringLights'
import { Tree } from './Tree'
import { SantaFlyby } from './SantaFlyby'
import { SnowControl } from './SnowControl'
import { VenueReveal } from './VenueReveal'
import { CalendarIcon, PinIcon, ShirtIcon, WalletIcon } from './Icons'

const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } }
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <motion.div variants={item} className="flex gap-3">
      <span className="mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/12 text-ice ring-1 ring-white/20">
        {icon}
      </span>
      <div>
        <dt className="text-[12px] uppercase tracking-wider text-ice">{label}</dt>
        <dd className="m-0 text-white">{children}</dd>
      </div>
    </motion.div>
  )
}

/** Thin snowdrift along the hero's bottom edge that builds over the first 20 seconds (once per visit). */
function SnowDrift() {
  const { motionOn } = useMotionPref()
  const [seen] = useState(() => {
    try {
      return sessionStorage.getItem('briz.drift') === '1'
    } catch {
      return true
    }
  })
  const [grown, setGrown] = useState(seen || !motionOn)
  useEffect(() => {
    if (grown) return
    const id = requestAnimationFrame(() => setGrown(true))
    try {
      sessionStorage.setItem('briz.drift', '1')
    } catch { /* ignore */ }
    return () => cancelAnimationFrame(id)
  }, [grown])
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-6 w-full origin-bottom sm:h-8"
      style={{ transform: `scaleY(${grown ? 1 : 0.05})`, transition: motionOn && !seen ? 'transform 20s cubic-bezier(.3,.1,.3,1)' : 'none' }}
    >
      <path
        d="M0 40 L0 26 Q60 14 130 22 T280 20 T430 24 T600 16 T760 24 T920 18 T1060 24 T1200 18 L1200 40 Z"
        fill="var(--bg)"
      />
    </svg>
  )
}

export function Hero({
  event,
  loaded,
  phase,
  open,
}: {
  event: EventSettings
  loaded: boolean
  phase: Phase
  open: boolean
}) {
  const toForm = () => {
    const el = document.getElementById('rsvp')
    el?.scrollIntoView({ behavior: document.documentElement.classList.contains('motion-off') ? 'auto' : 'smooth' })
    window.setTimeout(() => (document.getElementById('rsvp-heading') as HTMLElement | null)?.focus({ preventScroll: true }), 400)
  }

  const primary =
    phase === 'party-day' && event.venue_map_url ? (
      <a className="btn btn-light" href={event.venue_map_url} target="_blank" rel="noopener noreferrer">
        <PinIcon className="h-5 w-5" /> Open the map
      </a>
    ) : phase === 'after' ? (
      event.photos_url ? (
        <a className="btn btn-light" href={event.photos_url} target="_blank" rel="noopener noreferrer">
          See the photos
        </a>
      ) : null
    ) : open ? (
      <button type="button" className="btn btn-light" onClick={toForm}>
        RSVP by {formatShortDate(event.rsvp_deadline)}
      </button>
    ) : (
      <button type="button" className="btn btn-light" onClick={toForm}>
        See who's coming
      </button>
    )

  return (
    <header className="hero-sky relative overflow-hidden">
      <StringLights />
      <SantaFlyby />
      <SnowControl className="absolute right-3 top-[68px] z-[8] sm:right-6 sm:top-[76px]" />

      <div className="relative z-[6] mx-auto grid max-w-[1180px] items-center gap-4 px-5 pb-16 pt-24 sm:px-8 sm:pt-28 min-[760px]:grid-cols-[1.15fr_0.85fr] min-[760px]:gap-10 min-[760px]:pb-20">
        <motion.div variants={container} initial="hidden" animate="show" className="order-2 min-[760px]:order-1">
          {phase === 'after' && (
            <motion.p variants={item} className="mb-4 inline-block rounded-2xl bg-white/15 px-4 py-2 font-medium text-white ring-1 ring-white/25">
              Thanks for coming! It was a lovely evening.
            </motion.p>
          )}
          <motion.p variants={item} className="text-[14px] tracking-wide text-ice">
            {CONTENT.kicker}
          </motion.p>
          <motion.h1 variants={item} className="mt-2 text-[clamp(40px,6.4vw,62px)] font-medium text-white">
            {CONTENT.titleBefore}
            <em className="whitespace-nowrap font-medium text-mint">{CONTENT.titleItalic}</em>
          </motion.h1>
          <motion.p variants={item} className="mt-4 max-w-[34rem] text-[16.5px] text-white/90">
            {CONTENT.intro}
          </motion.p>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <Fact icon={<CalendarIcon className="h-5 w-5" />} label="When">
              {formatLongDate(event.starts_at)}
              <br />
              {formatTime(event.starts_at)} to {formatTime(event.ends_at)}{' '}
              <span className="text-ice">(Kathmandu time)</span>
            </Fact>
            <Fact icon={<PinIcon className="h-5 w-5" />} label="Where">
              {loaded ? <VenueReveal event={event} /> : <span className="opacity-70">Loading…</span>}
            </Fact>
            <Fact icon={<WalletIcon className="h-5 w-5" />} label="How it works">
              {CONTENT.howItWorks}
            </Fact>
            <Fact icon={<ShirtIcon className="h-5 w-5" />} label="Dress code">
              {CONTENT.dressCode}
            </Fact>
          </dl>

          <motion.div variants={item} className="mt-7 flex flex-wrap items-center gap-3">
            {primary}
            {phase === 'party-day' && (
              <button type="button" className="btn btn-ghost text-white" onClick={toForm}>
                See who's coming
              </button>
            )}
          </motion.div>
          <motion.p variants={item} className="mt-4 text-[15px] text-ice">
            {CONTENT.hostLine}.
          </motion.p>
        </motion.div>

        <div className="order-1 mx-auto w-[min(62vw,250px)] min-[760px]:order-2 min-[760px]:w-full min-[760px]:max-w-[380px]">
          <Tree className="h-auto w-full drop-shadow-[0_20px_40px_rgba(6,21,54,0.45)]" />
        </div>
      </div>
      <SnowDrift />
    </header>
  )
}
