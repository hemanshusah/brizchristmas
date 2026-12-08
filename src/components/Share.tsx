import { useState } from 'react'
import type { EventSettings } from '../lib/types'
import { formatShortDate, formatTime } from '../lib/time'
import { siteUrl } from '../lib/site'
import { CONTENT } from '../content'
import { ChatIcon, LinkIcon } from './Icons'
import { Reveal } from './Reveal'

export function Share({ event }: { event: EventSettings }) {
  const [copied, setCopied] = useState(false)
  const url = siteUrl()
  const text =
    `🎄 You're invited: ${CONTENT.shortTitle}, ${formatShortDate(event.starts_at)}, ${formatTime(event.starts_at)} to ${formatTime(event.ends_at)}. ` +
    `Warm drinks, good food, games and a little surprise. Pay for what you eat; plus-ones welcome. ` +
    `RSVP by ${formatShortDate(event.rsvp_deadline)}: ${url}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2200)
  }

  return (
    <section aria-labelledby="share-heading" className="mx-auto max-w-[1180px] px-5 pt-12 sm:px-8">
      <Reveal className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="share-heading" className="text-[28px]">Bring the team along</h2>
          <p className="mt-1 text-muted">Share the invite with anyone at Briz who might have missed it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
            <LinkIcon className="h-5 w-5" /> {copied ? 'Link copied!' : 'Copy invite link'}
          </button>
          <a className="btn btn-ghost btn-sm text-pine-ink" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            <ChatIcon className="h-5 w-5" /> Share on WhatsApp
          </a>
          <span role="status" aria-live="polite" className="sr-only">{copied ? 'Invite link copied' : ''}</span>
        </div>
      </Reveal>
    </section>
  )
}
