import { BRIZ_LOGO_PATHS, fitSize } from '../../components/games/ChristmasCard'

/**
 * Draws the personal Christmas card onto a canvas and returns it as a PNG, so players can keep it.
 * Mirrors ChristmasCard's layout: every number below is in "u", 1% of the card width (the
 * component's cqw), measured from the rendered card. A6 proportions, 1050 × 1480 px.
 */
const W = 1050
const H = Math.round((W * 148) / 105)
const u = W / 100
const DISPLAY = "'Cormorant Garamond', Georgia, serif"
const SANS = "'Jost', system-ui, sans-serif"
const GOLD = '#f6d98a'

export async function renderCardPng(card: { name: string; message: string | null; photo: string | null }): Promise<Blob> {
  const first = card.name.split(' ')[0]
  await Promise.all([
    document.fonts.load(`italic 500 40px ${DISPLAY}`),
    document.fonts.load(`500 40px ${DISPLAY}`),
    document.fonts.load(`500 40px ${SANS}`),
  ]).catch(() => undefined)
  const photo = card.photo ? await loadImage(card.photo).catch(() => null) : null

  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // background, clipped to the card's rounded corners
  ctx.save()
  roundRect(ctx, 0, 0, W, H, 3.2 * u)
  ctx.clip()
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0d2c86'); bg.addColorStop(0.42, '#1747b8'); bg.addColorStop(0.62, '#1a4fc4'); bg.addColorStop(1, '#0f3393')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  flakes(ctx)

  // soft spotlight behind the figure
  ctx.save()
  ctx.translate(50 * u, 70 * u)
  ctx.scale(1, 48 / 58)
  const spot = ctx.createRadialGradient(0, 0, 0, 0, 0, 58 * u)
  spot.addColorStop(0, 'rgba(215,232,255,.75)'); spot.addColorStop(0.42, 'rgba(150,190,255,.38)'); spot.addColorStop(1, 'rgba(90,140,240,0)')
  ctx.fillStyle = spot
  ctx.beginPath(); ctx.arc(0, 0, 58 * u, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  // header: Briz wordmark ✦ Christmas 2026
  const yearFont = `italic 400 ${4.1 * u}px ${DISPLAY}`
  ctx.font = yearFont
  const yearW = ctx.measureText('Christmas 2026').width
  const logoW = 4.6 * u * (503.11 / 221.18), gap = 2 * u, dotW = 1.75 * u
  let x = 50 * u - (logoW + gap + dotW + gap + yearW) / 2
  const hy = 10.88 * u
  ctx.save()
  ctx.translate(x, hy - 2.3 * u)
  ctx.scale((4.6 * u) / 221.18, (4.6 * u) / 221.18)
  ctx.fillStyle = '#fff'
  for (const d of BRIZ_LOGO_PATHS) ctx.fill(new Path2D(d))
  ctx.restore()
  x += logoW + gap
  ctx.fillStyle = GOLD
  ctx.font = `${2.2 * u}px ${SANS}`
  ctx.fillText('✦', x + dotW / 2, hy)
  x += dotW + gap
  ctx.fillStyle = '#dce8ff'
  ctx.font = yearFont
  ctx.textAlign = 'left'
  ctx.fillText('Christmas 2026', x, hy)
  ctx.textAlign = 'center'

  // MERRY CHRISTMAS, + first name in gold
  ctx.fillStyle = GOLD
  ctx.font = `500 ${2.6 * u}px ${SANS}`
  spaced(ctx, 'MERRY CHRISTMAS,', 50 * u, 19.83 * u, 0.3 * 2.6 * u)
  let nameSize = 11 * u
  ctx.font = `italic 500 ${nameSize}px ${DISPLAY}`
  const nameW = ctx.measureText(first).width
  if (nameW > 88 * u) { nameSize *= (88 * u) / nameW; ctx.font = `italic 500 ${nameSize}px ${DISPLAY}` }
  const ny = 27.92 * u
  const gold = ctx.createLinearGradient(0, ny - nameSize * 0.5, 0, ny + nameSize * 0.5)
  gold.addColorStop(0, '#fffaf0'); gold.addColorStop(0.6, GOLD); gold.addColorStop(1, '#dcae48')
  ctx.save()
  ctx.shadowColor = 'rgba(4,18,60,.45)'; ctx.shadowOffsetY = 0.5 * u; ctx.shadowBlur = 0.8 * u
  ctx.fillStyle = gold
  ctx.fillText(first, 50 * u, ny)
  ctx.restore()

  // the cut-out: whole figure, fitted into the stage and standing on its bottom edge
  const st = { x: 6 * u, y: 32 * u, w: 88 * u, h: 72 * u }
  if (photo) {
    const k = Math.min(st.w / photo.naturalWidth, st.h / photo.naturalHeight)
    const iw = photo.naturalWidth * k, ih = photo.naturalHeight * k
    const ix = st.x + (st.w - iw) / 2, iy = st.y + st.h - ih
    ctx.save()
    ctx.shadowColor = 'rgba(3,14,52,.5)'; ctx.shadowOffsetY = 1.2 * u; ctx.shadowBlur = 1.6 * u
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(photo, ix, iy, iw, ih)
    ctx.restore()
  } else {
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.arc(50 * u, 58 * u, 20 * u, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = 1.2 * u; ctx.strokeStyle = '#dce8ff'; ctx.stroke()
    ctx.fillStyle = '#1747b8'
    ctx.font = `italic 500 ${24 * u}px ${DISPLAY}`
    ctx.fillText(first.slice(0, 1), 50 * u, 58 * u)
  }

  // message panel
  const pn = { x: 7 * u, y: 104.35 * u, w: 86 * u, h: 30 * u }
  ctx.save()
  ctx.shadowColor = 'rgba(3,14,52,.45)'; ctx.shadowOffsetY = 2 * u; ctx.shadowBlur = 5 * u
  const pg = ctx.createLinearGradient(0, pn.y, 0, pn.y + pn.h)
  pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#eef3ff')
  ctx.fillStyle = pg
  roundRect(ctx, pn.x, pn.y, pn.w, pn.h, 2.6 * u)
  ctx.fill()
  ctx.restore()
  ctx.lineWidth = 0.3 * u; ctx.strokeStyle = 'rgba(220,174,72,.55)'
  roundRect(ctx, pn.x, pn.y, pn.w, pn.h, 2.6 * u)
  ctx.stroke()

  const size = fitSize(card.message ?? '') * u
  ctx.font = `500 ${size}px ${DISPLAY}`
  const lines = card.message ? wrap(ctx, card.message, pn.w - 8.8 * u) : []
  const lh = size * 1.3, signH = 3.68 * u, signGap = 1.8 * u
  const block = lines.length * lh + (lines.length ? signGap : 0) + signH
  let y = pn.y + 2.6 * u + (pn.h - 4.8 * u - block) / 2
  ctx.fillStyle = '#13265e'
  for (const l of lines) { ctx.fillText(l, 50 * u, y + lh / 2); y += lh }
  if (lines.length) y += signGap
  ctx.fillStyle = '#b58a2a'
  ctx.font = `500 ${2.3 * u}px ${SANS}`
  spaced(ctx, '✦  WITH LOVE, TEAM BRIZ  ✦', 50 * u, y + signH / 2, 0.26 * 2.3 * u)

  // thin gold frame
  ctx.lineWidth = 0.3 * u; ctx.strokeStyle = 'rgba(242,200,110,.8)'
  roundRect(ctx, 3 * u, 3 * u, W - 6 * u, H - 6 * u, 2 * u)
  ctx.stroke()
  ctx.restore()

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the image'))), 'image/png'))
}

/** Saves the card: the share sheet on phones (so "Save Image" lands in Photos), a download elsewhere. */
export async function saveCard(blob: Blob, name: string): Promise<void> {
  const fileName = `Briz-Christmas-card-${name.split(' ')[0]}.png`
  const file = new File([blob], fileName, { type: 'image/png' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My Briz Christmas card' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // they closed the share sheet
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Centred text with letter spacing, drawn letter by letter (canvas letterSpacing isn't everywhere yet). */
function spaced(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, spacing: number) {
  const chars = [...text]
  const widths = chars.map((c) => ctx.measureText(c).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)
  let x = cx - total / 2
  const align = ctx.textAlign
  ctx.textAlign = 'left'
  chars.forEach((c, i) => { ctx.fillText(c, x, cy); x += widths[i] + spacing })
  ctx.textAlign = align
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > max) { out.push(line); line = word } else line = next
    }
    out.push(line)
  }
  return out
}

function flakes(ctx: CanvasRenderingContext2D) {
  const sx = W / 100, sy = H / 141
  const f: [number, number, number, number][] = [
    [9, 22, 5, 0.13], [90, 16, 6.5, 0.12], [7, 50, 3.5, 0.1], [93, 46, 4.5, 0.11], [12, 74, 5, 0.09],
    [89, 72, 3.5, 0.11], [50, 4.5, 3, 0.1], [76, 30, 2.4, 0.16], [23, 33, 2.4, 0.16],
  ]
  const flake = new Path2D('M0 -12v24M-10.4 -6l20.8 12M-10.4 6l20.8 -12M-3 -9l3 2.4 3 -2.4M-3 9l3 -2.4 3 2.4')
  ctx.save()
  ctx.lineCap = 'round'
  for (const [x, y, s, o] of f) {
    ctx.save()
    ctx.translate(x * sx, y * sy)
    ctx.scale((s / 24) * sx, (s / 24) * sy)
    ctx.strokeStyle = `rgba(255,255,255,${o})`
    ctx.lineWidth = 1.6
    ctx.stroke(flake)
    ctx.restore()
  }
  ctx.fillStyle = 'rgba(255,255,255,.45)'
  for (const [x, y] of [[16, 40], [84, 26], [80, 58], [20, 64], [70, 12], [30, 14], [88, 86], [11, 90]]) {
    ctx.beginPath(); ctx.arc(x * sx, y * sy, 0.4 * sx, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}
