import { useEffect, useRef } from 'react'
import { useMotionPref, type SnowLevel } from '../lib/motionPref'

/*
  One full-page canvas, pointer-events: none, so it never blocks clicks.
  - Falling snow in three depth layers (count follows the visitor's Light / Snowy / Blizzard choice).
  - Flakes settle on the top edge of cards and buttons (.card, .btn, [data-snow]) as soft little drifts.
  - Moving the cursor (or a finger) across a drift brushes it off; the clumps fall to the bottom of the screen.
  - Snow collects along the whole bottom edge of the screen, up to a limit.
  - Sweep the cursor along that bottom snow to roll a snowball; it grows as it picks snow up.
    Click (or tap) the snowball to break it.
*/

const MULT: Record<SnowLevel, number> = { light: 1, snowy: 1.8, blizzard: 3 }
const COL = 3 // px per drift column
const BRUSH = 26 // brush radius
const GROUND_COL = 4
const GROUND_MAX = 16 // deepest the bottom snow gets
const GROUND_ZONE = 46 // how close to the bottom the cursor must be to roll snow
const BALL_MAX = 34

interface Flake { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number }
interface Clump { x: number; y: number; vx: number; vy: number; r: number; mass: number }
interface Pile { h: Float32Array; max: number; inset: number }
interface Ball { x: number; amount: number; angle: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function Snow() {
  const { motionOn, snowLevel } = useMotionPref()
  const ref = useRef<HTMLCanvasElement>(null)
  const level = useRef(snowLevel)
  level.current = snowLevel

  useEffect(() => {
    if (!motionOn) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0, h = 0, raf = 0, last = performance.now(), frame = 0
    const flakes: Flake[] = []
    const clumps: Clump[] = []
    const piles = new WeakMap<Element, Pile>()
    let surfaces: Element[] = []
    let ground = new Float32Array(0)
    let ball: Ball | null = null
    const pointer = { x: -1e4, y: -1e4, px: -1e4, moved: false }

    const target = () => Math.round((w < 640 ? 35 : 70) * MULT[level.current])

    const make = (anywhere: boolean): Flake => {
      const layer = Math.random() < 0.45 ? 0 : Math.random() < 0.6 ? 1 : 2 // far, mid, near
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -6,
        r: [1 + Math.random() * 0.8, 1.8 + Math.random(), 2.9 + Math.random() * 1.1][layer],
        speed: [14, 26, 42][layer] * rand(0.8, 1.2),
        sway: [8, 14, 22][layer] * Math.random(),
        phase: Math.random() * Math.PI * 2,
        alpha: [0.4 + Math.random() * 0.15, 0.55 + Math.random() * 0.2, 0.75 + Math.random() * 0.15][layer],
      }
    }

    const refreshSurfaces = () => {
      surfaces = [...document.querySelectorAll('.card, .btn, [data-snow]')]
    }

    const pileFor = (el: Element, r: DOMRect): Pile => {
      let p = piles.get(el)
      const cols = Math.max(1, Math.ceil(r.width / COL))
      if (!p || p.h.length !== cols) {
        const isButton = el.classList.contains('btn')
        p = {
          h: new Float32Array(cols),
          // buttons are fully rounded: keep the drift on the flat top; cards have 18px corners
          inset: isButton ? Math.min(r.height / 2, r.width / 3) : 16,
          max: isButton ? 5 : 10,
        }
        piles.set(el, p)
      }
      return p
    }

    /** Tallest in the middle, tapering to nothing well inside the edges. */
    const capAt = (p: Pile, i: number) => {
      const fromEdge = Math.min(i, p.h.length - 1 - i) * COL - p.inset
      return Math.max(0, Math.min(p.max, fromEdge * 0.22))
    }

    const relax = (arr: Float32Array, from: number, to: number, slope: number, cap: (i: number) => number) => {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = Math.max(0, from); i < Math.min(arr.length - 1, to); i++) {
          const d = arr[i] - arr[i + 1]
          if (Math.abs(d) > slope) {
            const move = (Math.abs(d) - slope) / 2
            if (d > 0) { arr[i] -= move; arr[i + 1] = Math.min(cap(i + 1), arr[i + 1] + move) }
            else { arr[i + 1] -= move; arr[i] = Math.min(cap(i), arr[i] + move) }
          }
        }
      }
    }

    const deposit = (p: Pile, col: number, amt: number) => {
      p.h[col] = Math.min(capAt(p, col), p.h[col] + amt)
      relax(p.h, col - 8, col + 8, 0.9, (i) => capAt(p, i))
    }

    const groundCap = () => GROUND_MAX
    const addGround = (x: number, amt: number) => {
      const c = Math.floor(x / GROUND_COL)
      if (c < 0 || c >= ground.length) return
      ground[c] = Math.min(GROUND_MAX, ground[c] + amt)
      relax(ground, c - 10, c + 10, 1.1, groundCap)
    }

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const cols = Math.ceil(w / GROUND_COL) + 1
      if (cols !== ground.length) {
        const g = new Float32Array(cols)
        g.set(ground.subarray(0, Math.min(cols, ground.length)))
        ground = g
      }
      while (flakes.length < target()) flakes.push(make(true))
    }

    const ballR = (b: Ball) => Math.min(BALL_MAX, 4 + Math.sqrt(b.amount) * 1.3)
    const groundAt = (x: number) => ground[Math.max(0, Math.min(ground.length - 1, Math.floor(x / GROUND_COL)))] || 0
    const ballY = (b: Ball) => h - groundAt(b.x) * 0.5 - ballR(b) + 1

    const breakBall = () => {
      if (!ball) return
      const r = ballR(ball)
      const cy = ballY(ball)
      const n = Math.min(40, 12 + Math.round(r))
      for (let k = 0; k < n; k++) {
        const a = rand(Math.PI * 1.05, Math.PI * 1.95)
        clumps.push({
          x: ball.x + Math.cos(a) * r * 0.5, y: cy + Math.sin(a) * r * 0.5,
          vx: Math.cos(a) * rand(60, 220), vy: Math.sin(a) * rand(120, 320),
          r: rand(1.2, 3), mass: (ball.amount / n) * 0.4,
        })
      }
      ball = null
    }

    /** Is a viewport point on the snowball? */
    const hitBall = (x: number, y: number) => {
      if (!ball) return false
      return Math.hypot(x - ball.x, y - ballY(ball)) < ballR(ball) + 8
    }

    const onMove = (x: number, y: number) => {
      if (pointer.x < -1e3) pointer.px = x // first sighting: no fling
      pointer.x = x
      pointer.y = y
      pointer.moved = true
    }
    const onPointer = (e: PointerEvent) => onMove(e.clientX, e.clientY)
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t) onMove(t.clientX, t.clientY)
    }
    // Clicking the snowball breaks it, and the click doesn't reach whatever is underneath.
    let swallowClick = false
    const onDown = (e: PointerEvent) => {
      if (hitBall(e.clientX, e.clientY)) {
        e.preventDefault()
        e.stopPropagation()
        swallowClick = true
        breakBall()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (swallowClick) {
        e.preventDefault()
        e.stopPropagation()
        swallowClick = false
      }
    }

    // A thin layer is already lying there when the page opens.
    const seedGround = () => {
      for (let c = 0; c < ground.length; c++) ground[c] = 7 + Math.sin(c * 0.13) * 1.2 + Math.sin(c * 0.037) * 2
    }

    const smoothPath = (pts: [number, number][]) => {
      // quadratic curves through midpoints: no corners, no outline
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i]
        const [nx, ny] = pts[i + 1]
        ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
      }
      const lastPt = pts[pts.length - 1]
      ctx.lineTo(lastPt[0], lastPt[1])
    }

    const tick = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.05)
      last = t
      if (frame++ % 45 === 0) refreshSurfaces()

      const vis: { r: DOMRect; p: Pile }[] = []
      for (const el of surfaces) {
        const r = el.getBoundingClientRect()
        if (r.width < 40 || r.top < 0 || r.top > h - GROUND_ZONE) continue
        vis.push({ r, p: pileFor(el, r) })
      }

      const want = target()
      if (flakes.length < want && frame % 2 === 0) flakes.push(make(false))

      ctx.clearRect(0, 0, w, h)

      // ── falling flakes
      ctx.fillStyle = '#eef4ff'
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i]
        const oldY = f.y
        f.y += f.speed * dt
        f.phase += dt * 0.9
        const x = f.x + Math.sin(f.phase) * f.sway
        let landed = false
        for (const { r, p } of vis) {
          if (x < r.left + p.inset || x > r.right - p.inset) continue
          const col = Math.min(p.h.length - 1, Math.max(0, Math.floor((x - r.left) / COL)))
          const top = r.top - p.h[col]
          // Only some flakes settle (the rest drift past in front), so lower surfaces get snow too.
          if (oldY < top && f.y >= top && p.h[col] < capAt(p, col) - 0.2 && Math.random() < 0.45) {
            deposit(p, col, f.r * 2.2)
            landed = true
            break
          }
        }
        const floor = h - groundAt(x)
        if (!landed && oldY < floor && f.y >= floor) {
          addGround(x, f.r * 0.35)
          landed = true
        }
        if (landed || f.y > h + 6) {
          if (flakes.length > want) { flakes.splice(i, 1); continue }
          Object.assign(f, make(false))
          continue
        }
        ctx.globalAlpha = f.alpha
        ctx.beginPath()
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // ── pointer: brush drifts, roll the snowball
      if (pointer.moved) {
        const dx = pointer.x - pointer.px
        const vx = Math.max(-1500, Math.min(1500, dx / Math.max(dt, 0.008)))
        for (const { r, p } of vis) {
          if (pointer.y < r.top - p.max - BRUSH || pointer.y > r.top + BRUSH * 0.6) continue
          if (pointer.x < r.left - BRUSH || pointer.x > r.right + BRUSH) continue
          let removed = 0
          const c0 = Math.max(0, Math.floor((pointer.x - BRUSH - r.left) / COL))
          const c1 = Math.min(p.h.length - 1, Math.ceil((pointer.x + BRUSH - r.left) / COL))
          for (let c = c0; c <= c1; c++) {
            if (p.h[c] > 0.2) { removed += p.h[c]; p.h[c] = 0 }
          }
          if (removed > 0) {
            const n = Math.min(12, Math.ceil(removed / 6))
            for (let k = 0; k < n && clumps.length < 320; k++) {
              clumps.push({
                x: pointer.x + rand(-BRUSH, BRUSH) * 0.6, y: r.top - rand(1, 6),
                vx: vx * 0.25 + rand(-60, 60), vy: -rand(60, 150),
                r: rand(1.3, 2.8), mass: removed / n,
              })
            }
          }
        }

        // Sweeping along the bottom rolls up a snowball that grows as it gathers snow.
        if (pointer.y > h - GROUND_ZONE && Math.abs(dx) > 0.5) {
          if (!ball) ball = { x: Math.max(6, Math.min(w - 6, pointer.x + Math.sign(dx) * 6)), amount: 1, angle: 0 }
          const r = ballR(ball)
          // the cursor pushes the ball from behind
          const ahead = pointer.x + Math.sign(dx) * (r * 0.9)
          if (Math.abs(ahead - ball.x) < r * 3 + 30) {
            const nx = Math.max(r, Math.min(w - r, ahead))
            const move = nx - ball.x
            ball.x = nx
            ball.angle += move / Math.max(r, 4)
            // gather the snow it rolls over
            const c0 = Math.max(0, Math.floor((Math.min(ball.x, ball.x - move) - r * 0.6) / GROUND_COL))
            const c1 = Math.min(ground.length - 1, Math.ceil((Math.max(ball.x, ball.x - move) + r * 0.6) / GROUND_COL))
            for (let c = c0; c <= c1; c++) {
              const take = Math.min(ground[c], ground[c] * 0.5 + 0.05)
              ground[c] -= take
              if (r < BALL_MAX) ball.amount += take * 0.6
            }
          }
        }
        pointer.px = pointer.x
        pointer.moved = false
      }

      // ── drifts on cards and buttons: soft gradient, no outline
      for (const { r, p } of vis) {
        let peak = 0
        for (let c = 0; c < p.h.length; c++) if (p.h[c] > peak) peak = p.h[c]
        if (peak < 0.4) continue
        const base = r.top + 1
        const g = ctx.createLinearGradient(0, base - peak, 0, base)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(0.55, '#f4f8ff')
        g.addColorStop(1, '#d9e4f6')
        ctx.fillStyle = g
        ctx.shadowColor = 'rgba(40, 70, 150, 0.35)'
        ctx.shadowBlur = 5
        ctx.shadowOffsetY = 0
        const first = Math.ceil(p.inset / COL)
        const lastC = p.h.length - 1 - first
        const pts: [number, number][] = [[r.left + p.inset, base]]
        for (let c = first; c <= lastC; c += 2) pts.push([r.left + c * COL + COL / 2, base - p.h[c]])
        pts.push([r.right - p.inset, base])
        ctx.beginPath()
        ctx.moveTo(pts[0][0], pts[0][1])
        smoothPath(pts)
        ctx.closePath()
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetY = 0
      }

      // ── clumps falling to the bottom
      ctx.fillStyle = '#f8fbff'
      for (let i = clumps.length - 1; i >= 0; i--) {
        const c = clumps[i]
        c.vy += 700 * dt
        c.vx *= 0.99
        c.x += c.vx * dt
        c.y += c.vy * dt
        if (c.vy > 0 && c.y >= h - groundAt(c.x) - 1) {
          addGround(c.x, Math.min(3, c.mass * 0.25))
          clumps.splice(i, 1)
          continue
        }
        if (c.x < -20 || c.x > w + 20) { clumps.splice(i, 1); continue }
        ctx.beginPath()
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // ── snow along the bottom of the screen
      {
        const g = ctx.createLinearGradient(0, h - GROUND_MAX, 0, h)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(0.5, '#f1f6ff')
        g.addColorStop(1, '#d6e2f5')
        ctx.fillStyle = g
        ctx.shadowColor = 'rgba(40, 70, 150, 0.32)'
        ctx.shadowBlur = 8
        ctx.shadowOffsetY = -1
        const pts: [number, number][] = []
        for (let c = 0; c < ground.length; c += 2) pts.push([c * GROUND_COL, h - ground[c]])
        pts.push([w, h - ground[ground.length - 1]])
        ctx.beginPath()
        ctx.moveTo(0, h + 2)
        ctx.lineTo(pts[0][0], pts[0][1])
        smoothPath(pts)
        ctx.lineTo(w, h + 2)
        ctx.closePath()
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetY = 0
      }

      // ── the snowball
      if (ball) {
        const r = ballR(ball)
        const cy = ballY(ball)
        const g = ctx.createRadialGradient(ball.x - r * 0.35, cy - r * 0.4, r * 0.1, ball.x, cy, r)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(1, '#d6e1f5')
        ctx.fillStyle = g
        ctx.shadowColor = 'rgba(20, 40, 100, 0.28)'
        ctx.shadowBlur = 6
        ctx.beginPath()
        ctx.arc(ball.x, cy, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.fillStyle = 'rgba(170, 190, 228, 0.5)'
        for (let k = 0; k < 4; k++) {
          const a = ball.angle + k * 1.6
          const d = r * (0.3 + 0.12 * k)
          ctx.beginPath()
          ctx.arc(ball.x + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(1, r * 0.1), 0, Math.PI * 2)
          ctx.fill()
        }
      }

      raf = requestAnimationFrame(tick)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    if (import.meta.env.DEV) {
      ;(window as unknown as { __snow: unknown }).__snow = {
        get ball() { return ball },
        clumps,
        ground: () => ground,
        flakes: () => flakes.length,
        pile: (el: Element) => piles.get(el),
      }
    }
    resize()
    seedGround()
    refreshSurfaces()
    raf = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('touchmove', onTouch, { passive: true })
    window.addEventListener('pointerdown', onDown, { capture: true })
    window.addEventListener('click', onClick, { capture: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('touchmove', onTouch)
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('click', onClick, { capture: true })
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [motionOn])

  if (!motionOn) return null
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      style={{ contain: 'strict' }}
    />
  )
}
