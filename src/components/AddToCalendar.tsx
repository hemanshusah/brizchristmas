import type { EventSettings } from '../lib/types'
import { downloadIcs, googleCalendarUrl } from '../lib/ics'
import { siteUrl } from '../lib/site'
import { CalendarIcon } from './Icons'

export function AddToCalendar({ event }: { event: EventSettings }) {
  return (
    <div className="flex flex-wrap gap-2">
      <a className="btn btn-primary btn-sm" href={googleCalendarUrl(event, siteUrl())} target="_blank" rel="noopener noreferrer">
        <CalendarIcon className="h-5 w-5" /> Google Calendar
      </a>
      <button type="button" className="btn btn-ghost btn-sm text-blue dark:text-ice" onClick={() => downloadIcs(event, siteUrl())}>
        Download .ics
      </button>
    </div>
  )
}
