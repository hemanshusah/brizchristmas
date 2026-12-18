import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { MyWelcome } from '../../lib/games/api'
import { ChristmasCard } from './ChristmasCard'
import { renderCardPng, saveCard } from '../../lib/games/cardImage'

const SEEN_KEY = 'briz.games.card'

/**
 * The player's personal Christmas card. It opens by itself the first time they log in on this
 * phone, then stays on their page as a tile they can tap to open it again.
 */
export function WelcomeCard({ card, seenKey, onOpenChange }: { card: MyWelcome; seenKey: string; onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { onOpenChange?.(open) }, [open, onOpenChange])
  const closeBtn = useRef<HTMLButtonElement>(null)
  const first = card.name.split(' ')[0]
  const [png, setPng] = useState<Blob | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)

  // Make the image as soon as the card opens, so tapping Download can open the share sheet
  // straight away (iPhones only allow that right on the tap).
  useEffect(() => {
    if (!open || png) return
    let live = true
    renderCardPng(card).then((b) => { if (live) setPng(b) }, () => { if (live) setSaveError(true) })
    return () => { live = false }
  }, [open, png, card])
  useEffect(() => { setPng(null) }, [card])

  const download = async () => {
    setSaveError(false)
    setSaving(true)
    try {
      await saveCard(png ?? (await renderCardPng(card)), card.name)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    let seen: string | null = null
    try { seen = localStorage.getItem(SEEN_KEY) } catch { /* private mode */ }
    if (seen !== seenKey) {
      const t = window.setTimeout(() => setOpen(true), 450)
      return () => window.clearTimeout(t)
    }
  }, [seenKey])

  const close = () => {
    setOpen(false)
    try { localStorage.setItem(SEEN_KEY, seenKey) } catch { /* private mode */ }
  }

  useEffect(() => {
    if (!open) return
    closeBtn.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <>
      <motion.button type="button" onClick={() => setOpen(true)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="group mt-4 flex w-full items-center gap-3.5 overflow-hidden rounded-[20px] border border-gold/40 p-2.5 pr-4 text-left transition active:scale-[.98]"
        style={{ background: 'linear-gradient(110deg, rgba(23,71,184,.55), rgba(63,124,240,.35) 55%, rgba(242,193,78,.16))' }}>
        <span className="relative h-[64px] w-[64px] flex-none overflow-hidden rounded-[14px]"
          style={{ background: 'radial-gradient(circle at 40% 30%, #fff, #a9c7ff 65%, #6f9cf2)' }}>
          {card.photo
            ? <img src={card.photo} alt="" className="absolute left-1/2 top-[8%] h-[230%] w-auto max-w-none -translate-x-1/2" />
            : <span className="flex h-full items-center justify-center font-display text-[30px] italic text-[#1747b8]">{first.slice(0, 1)}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11.5px] uppercase tracking-[.22em] text-gold">A card for you</span>
          <span className="font-display block text-[22px] italic leading-tight">Your Christmas card from Briz</span>
        </span>
        <span aria-hidden="true" className="text-[20px] text-gold transition group-hover:translate-x-0.5">›</span>
      </motion.button>

      {createPortal(<AnimatePresence>
        {open && (
          <motion.div key="card" role="dialog" aria-modal="true" aria-label={`Christmas card for ${first}`}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center px-5 py-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ background: 'radial-gradient(circle at 50% 40%, rgba(23,71,184,.55), rgba(3,10,30,.92) 70%)', backdropFilter: 'blur(6px)' }}
            onClick={(e) => { if (e.target === e.currentTarget) close() }}>
            <Sparkles />
            <motion.div style={{ width: 'min(88vw, calc((100dvh - 150px) * 105 / 148), 400px)', perspective: 1200 }}
              initial={{ rotateY: -70, scale: 0.7, y: 30, opacity: 0 }} animate={{ rotateY: 0, scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }} transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.1 }}>
              <div style={{ filter: 'drop-shadow(0 18px 40px rgba(0,0,0,.55))' }}>
                <ChristmasCard name={card.name} message={card.message} photo={card.photo} />
              </div>
            </motion.div>
            <motion.div className="mt-5 flex flex-wrap items-center justify-center gap-3"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
              <button type="button" onClick={download} disabled={saving}
                className="btn btn-ghost !min-h-[52px] !px-6 !text-[16px] text-white">
                <DownloadIcon />{saving ? 'Saving…' : 'Download'}
              </button>
              <button ref={closeBtn} type="button" onClick={close} className="btn btn-primary !min-h-[52px] !px-8 !text-[17px]">
                Let’s play ✦
              </button>
            </motion.div>
            {saveError && <p role="alert" className="mt-2 text-[13.5px] text-ice">Couldn’t save the card. Try again, or take a screenshot.</p>}
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  )
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
    </svg>
  )
}

function Sparkles() {
  const dots = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 37) % 100, y: (i * 61) % 100, d: (i % 6) * 0.35, s: 4 + (i % 4) * 2,
  }))
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {dots.map((p, i) => (
        <motion.span key={i} className="absolute text-gold" style={{ left: `${p.x}%`, top: `${p.y}%`, fontSize: p.s * 2 }}
          initial={{ opacity: 0, scale: 0.2 }} animate={{ opacity: [0, 1, 0], scale: [0.2, 1, 0.4] }}
          transition={{ duration: 2.4, delay: 0.3 + p.d, repeat: Infinity, repeatDelay: 1.6 + (i % 3) }}>✦</motion.span>
      ))}
    </div>
  )
}
