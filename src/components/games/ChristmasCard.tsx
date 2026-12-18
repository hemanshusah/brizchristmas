import type { CSSProperties } from 'react'

/**
 * A personal Briz Christmas card: the person's full Christmas cut-out (clean edge, thin white
 * border) standing in a soft spotlight, their name above and the message on a panel at the
 * bottom. Sized in container units, so the same card renders on a phone and prints as
 * A6 (105 × 148 mm) without changes.
 */
export function ChristmasCard({ name, message, photo, className = '', style }: {
  name: string
  message: string | null
  photo: string | null
  className?: string
  style?: CSSProperties
}) {
  const first = name.split(' ')[0]
  const msgSize = fitSize(message ?? '')
  return (
    <div className={`xcard ${className}`} style={style}>
      <style>{CARD_CSS}</style>
      <div className="xcard-in">
        <Flakes />
        <div className="xcard-spot" aria-hidden="true" />

        <header className="xcard-top">
          <BrizLogo className="xcard-logo" />
          <span className="xcard-dot" aria-hidden="true">✦</span>
          <span className="xcard-year">Christmas 2026</span>
        </header>

        <p className="xcard-greet">Merry Christmas,</p>
        <h2 className="xcard-name">{first}</h2>

        <div className="xcard-stage">
          {photo ? (
            <img className="xcard-photo" src={photo} alt={`${first} dressed for Christmas`} />
          ) : (
            <span className="xcard-initial" aria-hidden="true">{first.slice(0, 1)}</span>
          )}
        </div>

        <div className="xcard-panel">
          {message && <p className="xcard-msg" style={{ fontSize: `${msgSize}cqw` }}>{message}</p>}
          <p className="xcard-sign"><span aria-hidden="true">✦</span> With love, Team Briz <span aria-hidden="true">✦</span></p>
        </div>
        <div className="xcard-frame" aria-hidden="true" />
      </div>
    </div>
  )
}

/** Shapes of the official Briz wordmark (viewBox 0 0 503.11 221.18), shared with the card image. */
export const BRIZ_LOGO_PATHS = [
  'M296.56,221.12L313.24,62.43L354,62.43L337.32,221.12L296.56,221.12Z',
  'M351.08,221.12l4.15-39.52,91.01-78.41h-82.77l4.28-40.76h135.35l-4.3,40.76-93.36,77.17h85.26l-4.28,40.76h-135.35Z',
  'M0,221.18L23.25,0h86.32c12.67,0,23.94,2.64,33.5,7.85,9.55,5.2,16.94,12.18,21.95,20.75,5,8.54,6.97,18.22,5.85,28.79-1.2,11.39-5.06,21.18-11.47,29.1-6.44,7.94-14.15,14.03-22.91,18.1l-5.74,1.99h0l5.41,1.99c10.8,3.87,19.26,10.32,25.15,19.18,5.88,8.84,8.18,19.72,6.86,32.34-1.31,12.43-5.7,23.32-13.06,32.36-7.37,9.07-16.91,16.2-28.35,21.2-11.46,5.01-24.02,7.55-37.33,7.55H0ZM44.25,184.52h47.48c7.15,0,13.37-1.29,18.51-3.82,5.16-2.55,9.3-6.11,12.33-10.58,3.02-4.46,4.84-9.51,5.42-15.02s-.15-10.88-2.23-15.33c-2.09-4.48-5.6-8.04-10.43-10.59-4.8-2.53-11.07-3.82-18.63-3.82h-46.23l-6.22,59.17ZM54.1,90.86h42.81c6.53,0,12.29-1.24,17.1-3.67,4.83-2.44,8.75-5.84,11.65-10.11,2.89-4.26,4.62-8.89,5.13-13.78.54-5.09-.16-9.73-2.08-13.78-1.93-4.05-5.03-7.35-9.24-9.79-4.21-2.44-9.44-3.68-15.56-3.68h-44.05l-5.76,54.81Z',
  'M192.19,62.4h40.76s-2.71,25.79-2.71,25.79c3.22-4.98,7.26-9.38,12.12-13.22,4.86-3.84,10.42-6.89,16.68-9.18,6.25-2.28,12.81-3.42,19.65-3.42h20.8s-4.28,40.76-4.28,40.76h-27.33c-8.09,0-15.3,2.02-21.64,6.07-6.34,4.05-11.43,9.54-15.27,16.49-3.84,6.95-6.22,14.78-7.14,23.49l-7.55,71.88h-40.76l16.67-158.65',
  'M355.48,48.38L314.72,48.38L319,7.62L359.76,7.62L355.48,48.38Z',
]

/** The official Briz wordmark (from Briz-LogoAssets/SVG), white by default for the blue card. */
export function BrizLogo({ className = '', color = '#fff', title = 'Briz' }: { className?: string; color?: string; title?: string }) {
  return (
    <svg className={className} viewBox="0 0 503.11 221.18" role="img" aria-label={title} fill={color}>
      {BRIZ_LOGO_PATHS.map((d) => <path key={d} d={d} />)}
    </svg>
  )
}

/** Faint snowflakes scattered over the card. Fixed positions, so every card matches. */
function Flakes() {
  const f: [number, number, number, number][] = [
    [9, 22, 5, 0.13], [90, 16, 6.5, 0.12], [7, 50, 3.5, 0.1], [93, 46, 4.5, 0.11], [12, 74, 5, 0.09],
    [89, 72, 3.5, 0.11], [50, 4.5, 3, 0.1], [76, 30, 2.4, 0.16], [23, 33, 2.4, 0.16],
  ]
  return (
    <svg className="xcard-flakes" viewBox="0 0 100 141" preserveAspectRatio="none" aria-hidden="true">
      {f.map(([x, y, s, o], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s / 24})`} stroke="#fff" strokeOpacity={o} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M0 -12v24M-10.4 -6l20.8 12M-10.4 6l20.8 -12M-3 -9l3 2.4 3 -2.4M-3 9l3 -2.4 3 2.4" />
        </g>
      ))}
      {[[16, 40], [84, 26], [80, 58], [20, 64], [70, 12], [30, 14], [88, 86], [11, 90]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.4} fill="#fff" fillOpacity=".45" />
      ))}
    </svg>
  )
}

/**
 * Largest type size (in % of card width) at which the message fits the panel.
 * Estimated from the serif's average letter width, so every card keeps the same layout.
 */
export function fitSize(text: string): number {
  const width = 74 // text column, in % of card width
  const room = 19 // height available for the message
  for (const size of [4.8, 4.5, 4.2, 3.95, 3.7, 3.45, 3.2, 3]) {
    const perLine = width / (size * 0.44)
    const lines = text.split('\n').reduce((n, para) => n + Math.max(1, Math.ceil(para.length / perLine)), 0)
    if (lines * size * 1.3 <= room) return size
  }
  return 2.8
}

const CARD_CSS = `
.xcard { container-type: inline-size; aspect-ratio: 105 / 148; width: 100%; position: relative; }
.xcard-in {
  position: absolute; inset: 0; overflow: hidden; border-radius: 3.2cqw; color: #fff; text-align: center;
  display: flex; flex-direction: column; align-items: center;
  background: linear-gradient(180deg, #0d2c86 0%, #1747b8 42%, #1a4fc4 62%, #0f3393 100%);
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.xcard-flakes { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.xcard-spot { position: absolute; left: 50%; top: 70cqw; width: 116cqw; height: 96cqw; transform: translate(-50%, -50%); border-radius: 50%;
  background: radial-gradient(closest-side, rgba(215, 232, 255, .75) 0%, rgba(150, 190, 255, .38) 42%, rgba(90, 140, 240, 0) 100%); }
.xcard-frame { position: absolute; inset: 3cqw; border-radius: 2cqw; pointer-events: none; border: 0.3cqw solid rgba(242, 200, 110, .8); }

.xcard-top { position: relative; z-index: 1; margin-top: 7.6cqw; display: flex; align-items: center; gap: 2cqw; }
.xcard-logo { height: 4.6cqw; width: auto; display: block; }
.xcard-dot { color: #f6d98a; font-size: 2.2cqw; }
.xcard-year { font-family: var(--font-display); font-style: italic; font-size: 4.1cqw; color: #dce8ff; }

.xcard-greet { position: relative; z-index: 1; margin: 3.6cqw 0 0; font-family: var(--font-sans); font-size: 2.6cqw; font-weight: 500;
  letter-spacing: .3em; padding-left: .3em; text-transform: uppercase; color: #f6d98a; }
.xcard-name { position: relative; z-index: 1; margin: 0.4cqw 0 0; padding: 0 4cqw; font-family: var(--font-display); font-style: italic; font-weight: 500;
  font-size: 11cqw; line-height: 1.02; letter-spacing: -.01em;
  background: linear-gradient(180deg, #fffaf0 0%, #f6d98a 60%, #dcae48 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 .5cqw .8cqw rgba(4, 18, 60, .45)); }

/* the whole sticker, head to toe, fitted between the name and the message panel: never cropped */
.xcard-stage { position: absolute; left: 6cqw; right: 6cqw; top: 32cqw; height: 72cqw; display: flex; align-items: flex-end; justify-content: center; }
.xcard-photo { display: block; width: 100%; height: 100%; max-width: none; object-fit: contain; object-position: 50% 100%;
  filter: drop-shadow(0 1.2cqw 1.6cqw rgba(3, 14, 52, .5)) drop-shadow(0 0 .25cqw rgba(3, 14, 52, .35)); }
.xcard-initial { position: absolute; left: 50%; top: 6cqw; transform: translateX(-50%); width: 40cqw; height: 40cqw; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; background: #fff; border: 1.2cqw solid #dce8ff;
  font-family: var(--font-display); font-style: italic; font-size: 24cqw; color: #1747b8; }

.xcard-panel { position: absolute; z-index: 2; left: 7cqw; right: 7cqw; bottom: 6.6cqw; height: 30cqw; border-radius: 2.6cqw;
  display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2.6cqw 4.4cqw 2.2cqw;
  background: linear-gradient(180deg, #ffffff, #eef3ff);
  box-shadow: 0 -0.2cqw 0 rgba(255,255,255,.6), 0 2cqw 5cqw rgba(3, 14, 52, .45); border: 0.3cqw solid rgba(220, 174, 72, .55); }
.xcard-msg { margin: 0; font-family: var(--font-display); font-weight: 500; line-height: 1.3; color: #13265e; text-wrap: pretty; white-space: pre-line; }
.xcard-sign { margin: 1.8cqw 0 0; font-family: var(--font-sans); font-size: 2.3cqw; font-weight: 500; letter-spacing: .26em; padding-left: .26em;
  text-transform: uppercase; color: #b58a2a; }
.xcard-sign span { font-size: 1.8cqw; }
`
