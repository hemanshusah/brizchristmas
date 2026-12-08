import { useCallback, useEffect, useState } from 'react'
import { getBackend } from '../lib/api'
import type { Backend, Mine } from '../lib/backend'
import type { EventSettings, PrivateInput, Rsvp, SummaryRow } from '../lib/types'
import { DEFAULT_EVENT } from '../lib/types'
import { eventPhase, now, rsvpOpen } from '../lib/time'
import { Hero } from '../components/Hero'
import { Countdown } from '../components/Countdown'
import { AddToCalendar } from '../components/AddToCalendar'
import { ExpectStrip } from '../components/ExpectStrip'
import { RsvpForm } from '../components/RsvpForm'
import { GuestList } from '../components/GuestList'
import { Share } from '../components/Share'
import { Footer } from '../components/Footer'
import { Snow } from '../components/Snow'
import { Reveal } from '../components/Reveal'

/** Ticks once a minute so deadline / party-day / after-party states switch on their own. */
function useMinuteClock() {
  const [t, setT] = useState(() => now())
  useEffect(() => {
    const id = window.setInterval(() => setT(now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return t
}

export default function RsvpPage() {
  const [backend, setBackend] = useState<Backend | null>(null)
  const [event, setEvent] = useState<EventSettings>(DEFAULT_EVENT)
  const [summary, setSummary] = useState<SummaryRow[]>([])
  const [mine, setMine] = useState<Mine | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [announce, setAnnounce] = useState('')
  const clock = useMinuteClock()

  const load = useCallback(async () => {
    try {
      const b = await getBackend()
      if (!b) throw new Error('Supabase is not configured')
      setBackend(b)
      // Each part loads on its own, so one failing (e.g. the headcount) doesn't blank the rest.
      const [ev, list, me] = await Promise.allSettled([b.loadEvent(), b.loadSummary(), b.loadMine()])
      if (ev.status === 'fulfilled') setEvent(ev.value)
      if (list.status === 'fulfilled') setSummary(list.value)
      if (me.status === 'fulfilled') setMine(me.value)
      setLoaded(true)
      setLoadError(ev.status === 'rejected' || list.status === 'rejected')
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Live: counts and event settings
  useEffect(() => {
    if (!backend || !loaded) return
    const off = backend.subscribePublic({
      summary: (rows) =>
        setSummary((prev) => {
          if (rows.length > prev.length) setAnnounce(rows.length - prev.length === 1 ? 'Someone just replied.' : `${rows.length - prev.length} new replies.`)
          return rows
        }),
      event: (e) => setEvent(e),
    })
    return off
  }, [backend, loaded])

  // Refresh after coming back online or to a tab left open for a while
  useEffect(() => {
    const onOnline = () => loadError && load()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [load, loadError])

  const phase = eventPhase(event.starts_at, clock)
  const open = rsvpOpen(event, clock) && phase === 'before'

  const onSaved = (r: Rsvp, userId: string, priv: PrivateInput) => {
    // Keep the private answers too, so "Edit my reply" shows the spend and note just saved.
    setMine({ userId, rsvp: r, priv: { user_id: userId, ...priv, updated_at: r.updated_at } })
    backend?.loadSummary().then(setSummary, () => {})
  }

  return (
    <>
      <Snow />
      <Hero event={event} loaded={loaded || loadError} phase={phase} open={open} />

      <main>
        {phase !== 'after' && (
          <section aria-label="Countdown and calendar" className="mx-auto max-w-[1180px] px-5 pt-8 sm:px-8">
            <Reveal className="card flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-sans text-[13px] uppercase tracking-wider text-muted">
                  {phase === 'party-day' ? 'The party is' : 'Counting down to the party'}
                </h2>
                <div className="mt-3">
                  <Countdown startsAt={event.starts_at} />
                </div>
              </div>
              <div>
                <p className="mb-2">Add it to your calendar</p>
                <AddToCalendar event={event} />
              </div>
            </Reveal>
          </section>
        )}

        <ExpectStrip />

        <div className="mx-auto mt-12 grid max-w-[1180px] items-start gap-6 px-5 sm:px-8 min-[860px]:grid-cols-2">
          <RsvpForm backend={backend} mine={mine} open={open} deadline={event.rsvp_deadline} onSaved={onSaved} />
          <GuestList rows={summary} mine={mine?.rsvp ?? null} loading={!loaded && !loadError} announce={announce} />
        </div>

        <Share event={event} />
      </main>
      <Footer />
    </>
  )
}
