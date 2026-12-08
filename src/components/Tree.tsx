import { motion } from 'motion/react'

// Hand-built tree: three tiers with a shadow side and light edge, garland dashes,
// blue / white / silver ornaments, a breathing star and gifts at the base.
const ORNAMENTS = [
  { x: 160, y: 118, c: '#ffffff' }, { x: 132, y: 140, c: '#5b8cff' }, { x: 186, y: 146, c: '#dbe4f5' },
  { x: 112, y: 196, c: '#dbe4f5' }, { x: 160, y: 204, c: '#1747b8' }, { x: 206, y: 190, c: '#ffffff' },
  { x: 140, y: 222, c: '#ffffff' }, { x: 92, y: 268, c: '#5b8cff' }, { x: 132, y: 282, c: '#ffffff' },
  { x: 186, y: 276, c: '#dbe4f5' }, { x: 228, y: 264, c: '#1747b8' }, { x: 160, y: 250, c: '#d83a4a' },
  { x: 210, y: 228, c: '#5b8cff' },
]

export function Tree({ className = '' }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="An illustrated Christmas tree with a glowing star and gifts"
      viewBox="0 0 320 380"
      className={className}
    >
      <defs>
        <radialGradient id="star-halo">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#cfe0ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tree-floor">
          <stop offset="0" stopColor="#061536" stopOpacity="0.55" />
          <stop offset="1" stopColor="#061536" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="160" cy="352" rx="150" ry="18" fill="url(#tree-floor)" />

      <motion.g
        style={{ transformOrigin: '160px 345px', transformBox: 'view-box' }}
        initial={{ scaleY: 0, opacity: 0 }}
        animate={{ scaleY: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1.2, 0.36, 1] }}
      >
        {/* trunk */}
        <rect x="148" y="300" width="24" height="38" rx="3" fill="#5a3b25" />
        <rect x="160" y="300" width="12" height="38" rx="3" fill="#432a19" />

        {/* tiers: bottom, middle, top — each with a light left edge and a shadowed right half */}
        {[
          { top: 196, base: 312, half: 128 },
          { top: 130, base: 246, half: 100 },
          { top: 62, base: 176, half: 72 },
        ].map((t, i) => (
          <g key={i}>
            <path d={`M160 ${t.top} L${160 - t.half} ${t.base} Q160 ${t.base + 14} ${160 + t.half} ${t.base} Z`} fill="#1f8a5b" />
            <path d={`M160 ${t.top} L${160 + t.half} ${t.base} Q${160 + t.half / 2} ${t.base + 10} 160 ${t.base + 7} Z`} fill="#166b46" />
            <path d={`M160 ${t.top} L${160 - t.half} ${t.base}`} stroke="#3fcf8e" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
          </g>
        ))}

        {/* garland */}
        <g fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" opacity="0.9">
          <path d="M112 132 Q165 162 206 138" />
          <path d="M88 202 Q160 238 230 196" />
          <path d="M64 270 Q156 312 258 262" />
        </g>

        {/* ornaments */}
        {ORNAMENTS.map((o, i) => (
          <g key={i}>
            <circle cx={o.x} cy={o.y} r="7.5" fill={o.c} />
            <circle cx={o.x - 2.4} cy={o.y - 2.4} r="2.2" fill="#fff" opacity="0.7" />
          </g>
        ))}

        {/* star */}
        <circle className="star-glow" cx="160" cy="52" r="40" fill="url(#star-halo)" />
        <path
          d="M160 26 L167.6 44.6 L187.6 46 L172.3 58.9 L177.1 78.4 L160 67.8 L142.9 78.4 L147.7 58.9 L132.4 46 L152.4 44.6 Z"
          fill="#ffffff"
          stroke="#dbe4f5"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* gifts */}
      <motion.g
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.9 }}
      >
        <g>
          <rect x="44" y="306" width="58" height="44" rx="4" fill="#ffffff" />
          <rect x="68" y="306" width="10" height="44" fill="#1747b8" />
          <rect x="44" y="322" width="58" height="9" fill="#1747b8" />
          <path d="M73 306 q-16 -16 -20 -2 q6 6 20 2 q14 4 20 -2 q-4 -14 -20 2" fill="none" stroke="#1747b8" strokeWidth="4" />
        </g>
        <g>
          <rect x="214" y="296" width="64" height="54" rx="4" fill="#1747b8" />
          <rect x="241" y="296" width="10" height="54" fill="#ffffff" />
          <rect x="214" y="316" width="64" height="9" fill="#ffffff" />
          <path d="M246 296 q-16 -16 -20 -2 q6 6 20 2 q14 4 20 -2 q-4 -14 -20 2" fill="none" stroke="#ffffff" strokeWidth="4" />
        </g>
        <g>
          <rect x="176" y="322" width="40" height="28" rx="3" fill="#1f8a5b" />
          <rect x="192" y="322" width="8" height="28" fill="#cfe0ff" />
        </g>
        <g>
          <rect x="104" y="326" width="34" height="24" rx="3" fill="#dbe4f5" />
          <rect x="117" y="326" width="8" height="24" fill="#1f8a5b" />
        </g>
      </motion.g>
    </svg>
  )
}
