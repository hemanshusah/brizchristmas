// Everything is displayed in Kathmandu time, whatever the viewer's device says.
export const TZ = 'Asia/Kathmandu'

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...opts })

const weekdayLong = fmt({ weekday: 'long' })
const weekdayShort = fmt({ weekday: 'short' })
const dayMonthLong = fmt({ day: 'numeric', month: 'long' })
const dayMonthShort = fmt({ day: 'numeric', month: 'short' })
const year = fmt({ year: 'numeric' })
const time = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

const d = (iso: string | Date) => (typeof iso === 'string' ? new Date(iso) : iso)

/** "6:00 PM" */
export const formatTime = (iso: string | Date) => time.format(d(iso)).replace(/\u202f/g, ' ')
/** "Friday, 18 December 2026" */
export const formatLongDate = (iso: string | Date) =>
  `${weekdayLong.format(d(iso))}, ${dayMonthLong.format(d(iso))} ${year.format(d(iso))}`
/** "Tue, 15 Dec" */
export const formatShortDate = (iso: string | Date) => `${weekdayShort.format(d(iso))}, ${dayMonthShort.format(d(iso))}`
/** "Fri 18 Dec, 6:00 PM" */
export const formatDateTime = (iso: string | Date) =>
  `${weekdayShort.format(d(iso))} ${dayMonthShort.format(d(iso))}, ${formatTime(iso)}`
/** Calendar day in Kathmandu, "2026-12-18", for day comparisons. */
export const kathmanduDay = (iso: string | Date) => ymd.format(d(iso))

/** "2026-12-18T18:00" in Kathmandu time, for <input type="datetime-local">. */
export function toKathmanduLocalInput(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
/** Inverse of the above: treat the input as Kathmandu wall time (UTC+05:45, no DST). */
export const fromKathmanduLocalInput = (value: string) => new Date(`${value}:00+05:45`).toISOString()

export type Phase = 'before' | 'party-day' | 'after'
export function eventPhase(startsAt: string, at: Date = now()): Phase {
  const today = kathmanduDay(at)
  const day = kathmanduDay(startsAt)
  if (today < day) return 'before'
  if (today === day) return 'party-day'
  return 'after'
}

export function rsvpOpen(ev: { rsvp_open: boolean; rsvp_deadline: string }, at: Date = now()) {
  return ev.rsvp_open && at.getTime() <= new Date(ev.rsvp_deadline).getTime()
}

/** Current time. In dev builds, ?now=2026-12-18T19:00 (Kathmandu) lets you preview page states. */
export function now(): Date {
  if (import.meta.env.DEV) {
    const v = new URLSearchParams(location.search).get('now')
    if (v) {
      const offset = (Date.now() - bootTime) // let the clock keep ticking from the override
      return new Date(new Date(`${v.length === 16 ? v + ':00' : v}+05:45`).getTime() + offset)
    }
  }
  return new Date()
}
const bootTime = Date.now()
