import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// "Can't make it" is not a real option. It's an internal party, so we tease and send them back.
const LINES = [
  { title: 'Nah fam. 🙅', text: '“Can’t make it” isn’t on the menu this year. Try again.' },
  { title: 'Respectfully… no.', text: 'You’re coming. The snowman has spoken.' },
  { title: 'You thought you could ghost Christmas? 💀', text: 'Skill issue. Pick a better answer.' },
  { title: 'Not you trying to skip the party.', text: 'Bestie, the lights are already up. You have to join.' },
  { title: 'That button is just for decoration.', text: 'No cap, attendance is mandatory vibes only. Back you go.' },
  { title: 'Error 404: excuse not found.', text: 'Please choose “Yes” like the legend you are.' },
]

/** A snowman shaking its head and wagging a twig finger, looping like a reaction GIF. */
function NopeSnowman() {
  return (
    <motion.svg
      viewBox="0 0 160 170"
      className="mx-auto h-40 w-40"
      aria-hidden="true"
      initial={{ y: 30, opacity: 0, scale: 0.7 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 16 }}
    >
      {/* shadow */}
      <ellipse cx="80" cy="160" rx="46" ry="6" fill="rgba(10,25,70,0.25)" />
      {/* body */}
      <circle cx="80" cy="120" r="38" fill="#f7faff" stroke="#c9d7f0" strokeWidth="2" />
      <circle cx="80" cy="108" r="3" fill="#1b2c55" />
      <circle cx="80" cy="122" r="3" fill="#1b2c55" />
      <circle cx="80" cy="136" r="3" fill="#1b2c55" />
      {/* left arm, still */}
      <path d="M44 110 L18 94 M26 99 L20 88" stroke="#7a4b2a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      {/* right arm, wagging "no no no" */}
      <motion.g
        style={{ originX: '116px', originY: '108px' }}
        animate={{ rotate: [-18, 18, -18] }}
        transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path d="M116 108 L140 76 M140 76 L136 62" stroke="#7a4b2a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      </motion.g>
      {/* head, shaking */}
      <motion.g
        style={{ originX: '80px', originY: '82px' }}
        animate={{ rotate: [-9, 9, -9], x: [-3, 3, -3] }}
        transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle cx="80" cy="58" r="26" fill="#f7faff" stroke="#c9d7f0" strokeWidth="2" />
        {/* hat */}
        <rect x="58" y="28" width="44" height="7" rx="2" fill="#1747B8" />
        <rect x="66" y="8" width="28" height="22" rx="3" fill="#1747B8" />
        <rect x="66" y="23" width="28" height="5" fill="#2fa36b" />
        {/* unimpressed eyes */}
        <path d="M68 52 h8 M84 52 h8" stroke="#1b2c55" strokeWidth="3" strokeLinecap="round" />
        <path d="M66 46 l10 3 M94 46 l-10 3" stroke="#1b2c55" strokeWidth="2" strokeLinecap="round" />
        {/* carrot */}
        <path d="M80 58 L100 62 L80 64 Z" fill="#f08a24" />
        {/* flat mouth */}
        <path d="M70 72 q10 -3 20 0" stroke="#1b2c55" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        {/* scarf */}
        <path d="M58 80 q22 10 44 0 v7 q-22 10 -44 0 Z" fill="#d6455d" />
      </motion.g>
      {/* NOPE */}
      <motion.text
        x="128" y="40" textAnchor="middle" fontSize="20" fontWeight="700" fill="#d6455d"
        fontFamily="Jost, system-ui, sans-serif"
        animate={{ scale: [1, 1.18, 1], rotate: [8, -6, 8] }}
        transition={{ duration: 0.7, repeat: Infinity }}
        style={{ originX: '128px', originY: '34px' }}
      >
        NOPE
      </motion.text>
    </motion.svg>
  )
}

export function NoWay({ onClose }: { onClose: () => void }) {
  const [line] = useState(() => LINES[Math.floor(Math.random() * LINES.length)])
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    btn.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#061536]/60 p-5 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="noway-title"
        aria-describedby="noway-text"
        className="card w-full max-w-sm p-6 text-center"
        initial={{ y: 40, scale: 0.9, rotate: -2 }}
        animate={{ y: 0, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        <NopeSnowman />
        <h2 id="noway-title" className="mt-2 text-[28px]">{line.title}</h2>
        <p id="noway-text" className="mt-2 text-muted">{line.text}</p>
        <button ref={btn} type="button" className="btn btn-primary mt-5 w-full" onClick={onClose}>
          Okay okay, take me back
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
