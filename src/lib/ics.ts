import type { EventSettings } from './types'
import { CONTENT } from '../content'

const utcStamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export function venueText(ev: EventSettings) {
  if (!ev.venue_name) return CONTENT.venuePending
  return [ev.venue_name, ev.venue_area].filter(Boolean).join(', ')
}

function details(ev: EventSettings, siteUrl: string) {
  const lines = [CONTENT.intro, `Dress code: ${CONTENT.dressCode}.`]
  if (ev.venue_map_url) lines.push(`Map: ${ev.venue_map_url}`)
  lines.push(`RSVP and details: ${siteUrl}`)
  return lines.join('\n\n')
}

export function googleCalendarUrl(ev: EventSettings, siteUrl: string) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: CONTENT.shortTitle,
    dates: `${utcStamp(ev.starts_at)}/${utcStamp(ev.ends_at)}`,
    ctz: 'Asia/Kathmandu',
    details: details(ev, siteUrl),
    location: venueText(ev),
  })
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Fold lines at 75 octets as RFC 5545 asks. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let cur = ''
  let curLen = 0
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length
    if (curLen + len > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
      curLen = 0
    }
    cur += ch
    curLen += len
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function icsContent(ev: EventSettings, siteUrl: string) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Briz//Christmas RSVP//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:briz-christmas-2026@briz',
    `DTSTAMP:${utcStamp(new Date().toISOString())}`,
    `DTSTART:${utcStamp(ev.starts_at)}`,
    `DTEND:${utcStamp(ev.ends_at)}`,
    `SUMMARY:${esc(CONTENT.shortTitle)}`,
    `LOCATION:${esc(venueText(ev))}`,
    `DESCRIPTION:${esc(details(ev, siteUrl))}`,
    ...(ev.venue_map_url ? [`URL:${ev.venue_map_url}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadIcs(ev: EventSettings, siteUrl: string) {
  const blob = new Blob([icsContent(ev, siteUrl)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'briz-christmas-get-together.ics'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
