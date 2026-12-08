import { motion } from 'motion/react'
import { createPortal } from 'react-dom'

/** 36 snowflakes and stars bursting from a point on screen (viewport coordinates). */
export function Burst({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const parts = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2 + Math.random() * 0.3
    const d = 70 + Math.random() * 110
    return { a, d, star: i % 3 === 0, size: 10 + Math.random() * 10, rot: Math.random() * 360 }
  })
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed z-50" style={{ left: x, top: y }}>
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2 leading-none"
          style={{ fontSize: p.size, color: p.star ? '#f2c14e' : i % 2 ? '#cfe0ff' : '#5b8cff' }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
          animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d + 40, opacity: 0, scale: 1, rotate: p.rot }}
          transition={{ duration: 1.1, ease: [0.2, 0.8, 0.4, 1] }}
          onAnimationComplete={i === 0 ? onDone : undefined}
        >
          {p.star ? '★' : '❄'}
        </motion.span>
      ))}
    </div>,
    document.body,
  )
}

/** Gift box whose lid pops open. */
export function GiftBox() {
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 flex-none" aria-hidden="true">
      <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 14, delay: 0.1 }} style={{ transformOrigin: '40px 70px' }}>
        <rect x="14" y="36" width="52" height="38" rx="4" fill="var(--blue)" />
        <rect x="36" y="36" width="8" height="38" fill="#fff" />
        <motion.g
          initial={{ y: 0, rotate: 0 }}
          animate={{ y: -16, rotate: -18 }}
          transition={{ delay: 0.55, type: 'spring', stiffness: 260, damping: 10 }}
          style={{ transformOrigin: '12px 34px' }}
        >
          <rect x="10" y="26" width="60" height="12" rx="3" fill="#2b5fd6" />
          <rect x="36" y="26" width="8" height="12" fill="#fff" />
          <path d="M40 26 q-14 -16 -18 -2 q6 5 18 2 q12 3 18 -2 q-4 -14 -18 2" fill="none" stroke="#fff" strokeWidth="3.5" />
        </motion.g>
        <motion.g initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: -6 }} transition={{ delay: 0.75, duration: 0.5 }}>
          <path d="M40 14 l2.4 5 5.4.6 -4 3.6 1.2 5.3 -5-2.8 -5 2.8 1.2-5.3 -4-3.6 5.4-.6Z" fill="#f2c14e" />
        </motion.g>
      </motion.g>
    </svg>
  )
}
