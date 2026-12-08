// A sagging wire across the top of the hero with 24 bulbs that twinkle on their own delays.
const COLORS = ['#ffffff', '#cfe0ff', '#3fcf8e', '#ffffff', '#cfe0ff', '#3fcf8e', '#ffffff', '#ff6b7a']
const SWAGS = 4
const W = 1200
const PER = 6

function point(i: number, t: number) {
  // quadratic swag from (x0, 8) via (mid, 62) to (x1, 8)
  const x0 = (W / SWAGS) * i, x1 = (W / SWAGS) * (i + 1)
  const cx = (x0 + x1) / 2, y0 = 8, cy = 64
  const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1
  const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y0
  return { x, y }
}

const bulbs = Array.from({ length: SWAGS * PER }, (_, n) => {
  const i = Math.floor(n / PER), k = n % PER
  const { x, y } = point(i, (k + 0.5) / PER)
  // a pseudo-random but stable delay and cycle for each bulb
  const delay = ((n * 37) % 23) / 10
  const cycle = 2.5 + ((n * 13) % 11) / 10
  return { x, y, color: COLORS[(n * 5) % COLORS.length], delay, cycle, tilt: (k - 2.5) * 6 }
})

const wire = Array.from({ length: SWAGS }, (_, i) => {
  const x0 = (W / SWAGS) * i, x1 = (W / SWAGS) * (i + 1)
  return `M${x0} 8 Q${(x0 + x1) / 2} 64 ${x1} 8`
}).join(' ')

export function StringLights() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[70px] w-full overflow-visible sm:h-[84px]"
      style={{ overflow: "visible" }}
      viewBox={`0 0 ${W} 96`}
      preserveAspectRatio="xMidYMin slice"
    >
      <defs>
        <radialGradient id="bulb-glow">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.85" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={wire} fill="none" stroke="#061536" strokeWidth="2.5" />
      {bulbs.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.tilt})`} style={{ color: b.color }}>
          <circle
            className="bulb-glow"
            r="17"
            cy="14"
            fill="url(#bulb-glow)"
            style={{ ['--delay' as string]: `-${b.delay}s`, ['--cycle' as string]: `${b.cycle}s` }}
          />
          <rect x="-3" y="0" width="6" height="6" rx="1" fill="#0b2466" />
          <ellipse cx="0" cy="13" rx="5" ry="8" fill={b.color} />
          <ellipse cx="-1.6" cy="10.5" rx="1.4" ry="3" fill="#fff" opacity="0.6" />
        </g>
      ))}
    </svg>
  )
}
