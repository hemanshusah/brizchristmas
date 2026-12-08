import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMotionPref } from '../lib/motionPref'

const rand = (a: number, b: number) => a + Math.random() * (b - a)

/* ── Original illustration: Santa in a sleigh pulled by three reindeer ── */

function Legs({ frame }: { frame: 1 | 2 | 3 }) {
  const paths = {
    1: 'M12 6 L24 20 M9 6 L20 21 M-12 6 L-24 19 M-9 6 L-20 20',
    2: 'M12 6 L8 20 M9 6 L4 19 M-12 6 L-6 20 M-9 6 L-3 19',
    3: 'M12 6 L20 12 L14 19 M9 6 L16 13 L10 20 M-12 6 L-18 14 L-25 15 M-9 6 L-15 14 L-21 17',
  }[frame]
  return <path className={`gallop gallop-${frame}`} d={paths} stroke="#5a3820" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
}

function Reindeer({ x, y, nose = false }: { x: number; y: number; nose?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Legs frame={1} />
      <Legs frame={2} />
      <Legs frame={3} />
      <path d="M-20 -2 q-6 -4 -8 1" stroke="#8a5a3c" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="0" cy="0" rx="21" ry="9.5" fill="#8a5a3c" />
      <ellipse cx="2" cy="3" rx="15" ry="5" fill="#a8754f" />
      <path d="M14 -4 Q20 -14 24 -20 L30 -17 Q24 -8 20 2 Z" fill="#8a5a3c" />
      <ellipse cx="30" cy="-20" rx="8" ry="5.2" fill="#8a5a3c" transform="rotate(14 30 -20)" />
      <circle cx="37.5" cy="-17.5" r="2.6" fill={nose ? '#ff4d5e' : '#3b2414'} />
      <circle cx="30" cy="-22" r="1.2" fill="#140a04" />
      <path d="M26 -24 L22 -36 M22 -36 L17 -40 M22 -36 L26 -42 M28 -24 L29 -37 M29 -37 L25 -43 M29 -37 L34 -41" stroke="#e8d6b0" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M17 -10 Q22 -6 26 -12" stroke="#d83a4a" strokeWidth="3" fill="none" />
    </g>
  )
}

export function SleighArt() {
  return (
    <svg viewBox="0 0 430 130" className="h-full w-full overflow-visible">
      {/* reins with gold bells */}
      <g stroke="#f2c14e" strokeWidth="1.6" fill="none" opacity="0.95">
        <path d="M150 62 Q205 52 246 74" />
        <path d="M150 62 Q250 40 316 66" />
        <path d="M150 62 Q300 30 386 58" />
      </g>
      {[[198, 58], [232, 66], [270, 52], [300, 58], [340, 48], [370, 52]].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill="#f2c14e" stroke="#b8891d" strokeWidth="0.8" />
      ))}

      <Reindeer x={236} y={84} />
      <Reindeer x={306} y={76} />
      <Reindeer x={376} y={68} nose />

      {/* sack of gifts */}
      <path d="M24 64 Q14 30 40 26 Q60 22 66 40 L70 66 Z" fill="#7a5233" />
      <rect x="30" y="18" width="16" height="14" rx="2" fill="#ffffff" transform="rotate(-12 38 25)" />
      <rect x="48" y="16" width="14" height="13" rx="2" fill="#1f8a5b" transform="rotate(10 55 22)" />
      <path d="M36 14 l4 10 M54 13 l-2 10" stroke="#d83a4a" strokeWidth="2" />

      {/* Santa */}
      <circle cx="104" cy="44" r="18" fill="#d83a4a" />
      <rect x="94" y="54" width="22" height="6" fill="#2b1a10" />
      <circle cx="110" cy="22" r="10" fill="#f6c7a1" />
      <path d="M100 26 Q110 44 121 25 Q118 34 110 36 Q103 34 100 26 Z" fill="#ffffff" />
      <path d="M99 18 Q104 2 122 12 Q128 16 126 20 L99 20 Z" fill="#d83a4a" />
      <rect x="97" y="17" width="27" height="5" rx="2.5" fill="#ffffff" />
      <circle cx="127" cy="20" r="3.4" fill="#ffffff" />
      <circle cx="114" cy="21" r="1.2" fill="#2b1a10" />
      <path d="M118 44 Q132 50 146 60" stroke="#d83a4a" strokeWidth="7" strokeLinecap="round" />
      <circle cx="148" cy="61" r="4" fill="#2b1a10" />

      {/* sleigh body and runner */}
      <path d="M14 58 L150 58 Q168 58 168 44 Q176 46 174 58 Q170 86 140 88 L40 88 Q18 88 14 70 Z" fill="#b8283a" />
      <path d="M14 58 L150 58" stroke="#f2c14e" strokeWidth="3" />
      <path d="M30 74 Q80 80 140 72" stroke="#f2c14e" strokeWidth="2" fill="none" opacity="0.8" />
      <path d="M40 88 L40 100 M140 88 L140 100" stroke="#c9d3e6" strokeWidth="3" />
      <path d="M10 98 Q8 104 18 104 L160 104 Q186 104 186 88 Q186 80 178 82" stroke="#c9d3e6" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/* ── The fly-by ── */

interface Pass { id: number; dir: 'ltr' | 'rtl'; scale: number; top: number; duration: number; width: number }

export function SantaFlyby() {
  const { motionOn } = useMotionPref()
  const wrap = useRef<HTMLDivElement>(null)
  const [pass, setPass] = useState<Pass | null>(null)
  const [hoho, setHoho] = useState(false)
  const [gift, setGift] = useState<{ id: number; x: number; y: number } | null>(null)
  const dropped = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const start = useCallback(() => {
    if (document.hidden || !wrap.current) {
      timer.current = window.setTimeout(start, 5000)
      return
    }
    const far = Math.random() < 0.3
    dropped.current = false
    setHoho(false)
    setPass({
      id: Date.now(),
      dir: far ? 'rtl' : 'ltr',
      scale: far ? 0.55 : 1,
      top: far ? rand(4, 14) : rand(10, 26),
      duration: rand(7, 9),
      width: wrap.current.offsetWidth,
    })
  }, [])

  useEffect(() => {
    if (!motionOn) {
      setPass(null)
      return
    }
    timer.current = window.setTimeout(start, rand(6000, 10000))
    return () => window.clearTimeout(timer.current)
  }, [motionOn, start])

  const finished = () => {
    setPass(null)
    timer.current = window.setTimeout(start, rand(45000, 75000))
  }

  const onSleighClick = (e: React.MouseEvent) => {
    if (dropped.current || !wrap.current) return
    dropped.current = true
    const box = wrap.current.getBoundingClientRect()
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setGift({ id: Date.now(), x: r.left - box.left + r.width * 0.22, y: r.top - box.top + r.height * 0.5 })
    setHoho(true)
    window.setTimeout(() => setHoho(false), 1600)
  }

  if (!motionOn) return null
  const baseW = typeof window !== 'undefined' && window.innerWidth < 640 ? 200 : 290
  const w = baseW * (pass?.scale ?? 1)

  return (
    <div ref={wrap} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[7] h-[340px] sm:h-[300px]">
      {pass && (
          <motion.div
            key={pass.id}
            className="absolute left-0"
            style={{ top: `${pass.top}%`, width: w, height: w * (130 / 430) }}
            initial={{ x: pass.dir === 'ltr' ? -w - 40 : pass.width + 40, y: 30 }}
            animate={{
              x: pass.dir === 'ltr' ? pass.width + 40 : -w - 40,
              y: [30, -14, -22, 0, 26],
            }}
            transition={{ duration: pass.duration, ease: 'linear', y: { duration: pass.duration, ease: 'easeInOut' } }}
            onAnimationComplete={finished}
          >
            {/* sparkle trail */}
            <div className="absolute top-1/2" style={pass.dir === 'ltr' ? { right: '100%' } : { left: '100%' }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="sparkle absolute block rounded-full bg-white"
                  style={{
                    width: 4 - i * 0.5, height: 4 - i * 0.5,
                    [pass.dir === 'ltr' ? 'right' : 'left']: i * 14,
                    top: (i % 2 ? -6 : 6) + i * 2,
                    animationDelay: `${i * 0.15}s`,
                  }}
                />
              ))}
            </div>
            <div
              className="sleigh-bob pointer-events-auto h-full w-full cursor-pointer"
              style={{ transform: pass.dir === 'rtl' ? 'scaleX(-1)' : undefined, opacity: pass.scale < 1 ? 0.85 : 1 }}
              onClick={onSleighClick}
            >
              <SleighArt />
            </div>
            <AnimatePresence>
              {hoho && (
                <motion.span
                  className="absolute -top-8 left-1/4 whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm text-[#0b2466] shadow"
                  initial={{ opacity: 0, scale: 0.6, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                >
                  Ho ho ho!
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
      )}
      {gift && <GiftDrop key={gift.id} x={gift.x} y={gift.y} onDone={() => setGift(null)} />}
    </div>
  )
}

function GiftDrop({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const [burst, setBurst] = useState(false)
  const fall = 150
  return (
    <div className="absolute" style={{ left: x, top: y }}>
      {!burst && (
        <motion.svg
          width="22" height="22" viewBox="0 0 22 22"
          initial={{ y: 0, rotate: 0 }}
          animate={{ y: fall, rotate: 140 }}
          transition={{ duration: 0.9, ease: 'easeIn' }}
          onAnimationComplete={() => setBurst(true)}
        >
          <rect x="2" y="6" width="18" height="14" rx="2" fill="#ffffff" />
          <rect x="9" y="6" width="4" height="14" fill="#1747b8" />
          <rect x="1" y="4" width="20" height="4" rx="1" fill="#cfe0ff" />
        </motion.svg>
      )}
      {burst &&
        Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return (
            <motion.span
              key={i}
              className="absolute text-[13px] leading-none text-white"
              style={{ top: fall + 6, left: 6 }}
              initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
              animate={{ x: Math.cos(a) * 40, y: Math.sin(a) * 40 - 10, opacity: 0, scale: 1.1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              onAnimationComplete={i === 0 ? onDone : undefined}
            >
              ❄
            </motion.span>
          )
        })}
    </div>
  )
}
