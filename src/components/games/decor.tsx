import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useMotionPref } from '../../lib/motionPref'

/*
  Hand-drawn ornaments for the games pages: baubles, a round-progress garland, gift tags,
  a sealed present, the secret-mission envelope. All SVG and CSS; sizes come in through `u`
  (px on phones, vh on the TV) so one component serves both.
*/

export type Unit = (n: number) => string
export const pxUnit: Unit = (n) => `${n}px`
/** TV: 1 phone pixel ≈ 0.2vh (about 2.2 px on a 1080p screen, readable from five metres) */
export const tvUnit: Unit = (n) => `${+(n * 0.2).toFixed(3)}vh`

// Team colours in order: Blue, Green, White, Silver, Gold, Red (animals use the same order).
const SWATCH = [
  { bg: '#2d5bd0', fg: '#ffffff' },
  { bg: '#1f8a5b', fg: '#ffffff' },
  { bg: '#ffffff', fg: '#0b2466' },
  { bg: '#c9d3e6', fg: '#0b2466' },
  { bg: '#f2c14e', fg: '#3a2a00' },
  { bg: '#d83a4a', fg: '#ffffff' },
]
export const teamSwatch = (index: number) => SWATCH[index % SWATCH.length]

/* ── Baubles ─────────────────────────────────────────────────────────────── */

type Tone = 'gold' | 'silver' | 'bronze' | 'blue' | 'berry' | 'pine' | 'ghost'
const TONES: Record<Tone, [string, string, string]> = {
  //       highlight   body       shadow
  gold: ['#fff4c9', '#efbd45', '#9c6c12'],
  silver: ['#ffffff', '#d5deef', '#7d8aa8'],
  bronze: ['#ffdcc0', '#d8894a', '#7d421a'],
  blue: ['#bcd1ff', '#3a67d8', '#0f2a78'],
  berry: ['#ffc2c9', '#d83a4a', '#7a1420'],
  pine: ['#c6f2db', '#2a9a68', '#0e4a30'],
  ghost: ['rgba(255,255,255,.35)', 'rgba(255,255,255,.10)', 'rgba(255,255,255,.04)'],
}
export const placeTone = (place: number): Tone => (place === 1 ? 'gold' : place === 2 ? 'silver' : 'bronze')

/**
 * A glass bauble hanging from its string. `children` sits in the middle (a numeral, usually).
 * `drop` is the string length above the cap, as a fraction of the width.
 */
export function Bauble({
  tone = 'gold',
  width,
  drop = 0.35,
  swing = true,
  delay = 0,
  children,
  label,
}: {
  tone?: Tone
  width: string
  drop?: number
  swing?: boolean
  delay?: number
  children?: ReactNode
  label?: string
}) {
  const id = useId().replace(/:/g, '')
  const [hi, body, shade] = TONES[tone]
  const h = 100 + drop * 100
  const top = drop * 100
  return (
    <div
      className={`relative inline-block ${swing ? 'swing' : ''}`}
      style={{ width, aspectRatio: `100 / ${h + 6}`, animationDelay: `${-delay}s` }}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <svg viewBox={`0 0 100 ${h + 6}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id={`b${id}`} cx="35%" cy="32%" r="75%">
            <stop offset="0" stopColor={hi} />
            <stop offset="0.45" stopColor={body} />
            <stop offset="1" stopColor={shade} />
          </radialGradient>
          <linearGradient id={`c${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#8a6a1c" />
            <stop offset="0.5" stopColor="#f6dc8a" />
            <stop offset="1" stopColor="#8a6a1c" />
          </linearGradient>
        </defs>
        {drop > 0 && <path d={`M50 0 V${top}`} stroke="rgba(255,255,255,.45)" strokeWidth="1.2" />}
        <path d={`M45 ${top + 1} q5 -7 10 0`} fill="none" stroke="#e8cf86" strokeWidth="1.6" />
        <rect x="40" y={top + 1} width="20" height="9" rx="2" fill={`url(#c${id})`} />
        <rect x="40" y={top + 4} width="20" height="1.2" fill="rgba(0,0,0,.25)" />
        <circle cx="50" cy={top + 55} r="45" fill={`url(#b${id})`} />
        {tone !== 'ghost' && (
          <>
            {/* a fine etched band and a window reflection */}
            <path d={`M8 ${top + 60} Q50 ${top + 74} 92 ${top + 60}`} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="1.4" />
            <path d={`M8 ${top + 64} Q50 ${top + 78} 92 ${top + 64}`} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="1" strokeDasharray="1.5 3" />
            <ellipse cx="33" cy={top + 33} rx="11" ry="6.5" transform={`rotate(-35 33 ${top + 33})`} fill="rgba(255,255,255,.55)" />
            <ellipse cx="68" cy={top + 82} rx="9" ry="3" transform={`rotate(-30 68 ${top + 82})`} fill="rgba(255,255,255,.18)" />
          </>
        )}
        {tone === 'ghost' && <circle cx="50" cy={top + 55} r="44.5" fill="none" stroke="rgba(255,255,255,.35)" strokeDasharray="3 4" />}
      </svg>
      {children != null && (
        <div className="absolute inset-x-0 flex items-center justify-center" style={{ top: `${((top + 10) / (h + 6)) * 100}%`, height: `${(90 / (h + 6)) * 100}%` }}>
          {children}
        </div>
      )}
    </div>
  )
}

/* ── Round garland ───────────────────────────────────────────────────────── */

/** A sagging garland with one small bauble per scored round: lit when done, glowing when live. */
export function RoundGarland({ total, done, live, u }: { total: number; done: number; live: boolean; u: Unit }) {
  if (total <= 0) return null
  // wire: quadratic from (0,1) via (50,C) to (100,1), in a 100×30 box drawn u(30) tall
  const C = 30
  const wireY = (t: number) => 1 + 2 * t * (1 - t) * (C - 1)
  return (
    <div className="relative w-full" style={{ height: u(62) }} aria-label={`Round ${Math.min(done + (live ? 1 : 0), total)} of ${total}`} role="img">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-x-0 top-0 w-full" style={{ height: u(30) }} aria-hidden="true">
        <path d={`M0 1 Q50 ${C} 100 1`} fill="none" stroke="rgba(207,224,255,.4)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: total }, (_, i) => {
        const t = (i + 0.5) / total
        const state = i < done ? 'done' : i === done && live ? 'live' : 'todo'
        return (
          <div key={i} className="absolute -translate-x-1/2" style={{ left: `${t * 100}%`, top: u(wireY(t) - 1) }}>
            <div className={state === 'live' ? 'pulse-glow rounded-full' : ''}>
              <Bauble tone={state === 'done' ? 'gold' : state === 'live' ? 'berry' : 'ghost'} width={u(24)} drop={0.3} swing={state !== 'todo'} delay={i * 0.4}>
                <span style={{ fontSize: u(11), color: state === 'done' ? '#5a3c00' : '#fff' }} className="font-medium">{i + 1}</span>
              </Bauble>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ── Gift tag (teams) ────────────────────────────────────────────────────── */

export function GiftTag({ index, label, members, u, highlight }: { index: number; label: string; members: string[]; u: Unit; highlight?: string }) {
  const s = teamSwatch(index)
  const light = s.bg === '#ffffff' || s.bg === '#c9d3e6' || s.bg === '#f2c14e'
  return (
    <div className="tag-shape relative" style={{ background: s.bg, color: s.fg, padding: `${u(12)} ${u(14)} ${u(12)} ${u(30)}`, borderRadius: u(10) }}>
      <span className="absolute rounded-full" style={{ left: u(11), top: '50%', width: u(9), height: u(9), marginTop: u(-4.5), background: 'var(--blue-deep)', boxShadow: `0 0 0 ${u(2)} ${light ? 'rgba(11,36,102,.25)' : 'rgba(255,255,255,.4)'}` }} aria-hidden="true" />
      <p className="font-display italic leading-none" style={{ fontSize: u(22) }}>{label}</p>
      <ul className="mt-1 flex flex-wrap" style={{ gap: `${u(4)} ${u(10)}`, fontSize: u(14), marginTop: u(6) }}>
        {members.length ? members.map((m) => (
          <li key={m} style={m === highlight ? { fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: u(3) } : undefined}>{m}</li>
        )) : <li className="opacity-70">No one yet</li>}
      </ul>
    </div>
  )
}

/* ── Sealed present (scores hidden) ──────────────────────────────────────── */

export function SealedGift({ width }: { width: string }) {
  return (
    <svg viewBox="0 0 160 150" style={{ width }} className="overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="gift-box" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f5fd6" /><stop offset="1" stopColor="#123a9e" />
        </linearGradient>
        <linearGradient id="gift-ribbon" x1="0" x2="1">
          <stop offset="0" stopColor="#b9851c" /><stop offset="0.5" stopColor="#ffe7a0" /><stop offset="1" stopColor="#b9851c" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="144" rx="58" ry="5" fill="rgba(0,0,0,.25)" />
      <rect x="28" y="62" width="104" height="80" rx="5" fill="url(#gift-box)" />
      <rect x="72" y="62" width="16" height="80" fill="url(#gift-ribbon)" />
      <g className="lid-bob">
        <rect x="22" y="46" width="116" height="22" rx="5" fill="#3a6be0" />
        <rect x="72" y="46" width="16" height="22" fill="url(#gift-ribbon)" />
        <path d="M80 46c-10-22-38-20-30-4 4 7 18 6 30 4Z" fill="url(#gift-ribbon)" />
        <path d="M80 46c10-22 38-20 30-4-4 7-18 6-30 4Z" fill="url(#gift-ribbon)" />
        <circle cx="80" cy="45" r="6" fill="#f2c14e" />
      </g>
      {/* little tag */}
      <path d="M118 84 l26 -6 4 18 -26 6 z" fill="#fbf6ea" />
      <circle cx="122" cy="88" r="1.6" fill="#0b2466" />
      <path d="M122 88 q-6 -6 -14 -4" stroke="#fbf6ea" strokeWidth="1" fill="none" />
      <text x="127" y="94" fontSize="6.5" fill="#0b2466" transform="rotate(-13 133 90)" fontFamily="Jost, sans-serif" letterSpacing="0.6">SHH</text>
    </svg>
  )
}

/* ── Numbers that count up ───────────────────────────────────────────────── */

export function CountUp({ value }: { value: number }) {
  const { motionOn } = useMotionPref()
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (!motionOn || from.current === value) { from.current = value; setShown(value); return }
    const start = performance.now(), a = from.current, d = 700
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / d)
      setShown(Math.round(a + (value - a) * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, motionOn])
  return <>{shown}</>
}

/** Remembers each name's last points; returns who just gained and by how much (for a "+3" flash). */
export function useGains(rows: { name: string; points: number }[] | null) {
  const prev = useRef<Map<string, number> | null>(null)
  const [gains, setGains] = useState<Record<string, number>>({})
  useEffect(() => {
    if (!rows) return
    const before = prev.current
    prev.current = new Map(rows.map((r) => [r.name, r.points]))
    if (!before) return
    const g: Record<string, number> = {}
    for (const r of rows) {
      const b = before.get(r.name)
      if (b != null && r.points > b) g[r.name] = r.points - b
    }
    if (Object.keys(g).length) {
      setGains(g)
      const t = window.setTimeout(() => setGains({}), 4000)
      return () => window.clearTimeout(t)
    }
  }, [rows])
  return gains
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/** True on phone-sized screens (also when a phone is turned sideways). */
export function useIsPhone() {
  const q = '(max-width: 640px), (max-height: 500px) and (pointer: coarse)'
  const [phone, setPhone] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setPhone(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return phone
}

/** Shown while the board is paused for the final rounds (auto mode). */
export function PausedBanner({ rounds, u }: { rounds: number; u: Unit }) {
  return (
    <div role="status" className="flex items-center rounded-2xl border border-gold/40 bg-[linear-gradient(90deg,rgba(243,205,98,.16),rgba(243,205,98,.04))]"
      style={{ gap: u(12), padding: `${u(10)} ${u(14)}`, marginBottom: u(14) }}>
      <span aria-hidden="true" className="pulse-glow flex flex-none items-center justify-center rounded-full bg-gold/90"
        style={{ width: u(30), height: u(30), gap: u(3) }}>
        <span className="rounded-sm bg-[#3a2a00]" style={{ width: u(4), height: u(12) }} />
        <span className="rounded-sm bg-[#3a2a00]" style={{ width: u(4), height: u(12) }} />
      </span>
      <span className="min-w-0">
        <span className="block font-display italic leading-tight text-gold" style={{ fontSize: u(19) }}>Scores paused</span>
        <span className="block text-ice" style={{ fontSize: u(13.5) }}>
          Standings from before the final {rounds === 1 ? 'round' : `${rounds} rounds`}. Those points stay secret until the reveal. Everything to play for!
        </span>
      </span>
    </div>
  )
}
