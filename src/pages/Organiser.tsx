import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getBackend } from '../lib/api'
import type { Backend, OrganiserSession } from '../lib/backend'
import type { EventSettings, OrganiserRow, Spend, Status } from '../lib/types'
import { FOOD_LABEL, SPEND_LABEL, STATUS_LABEL } from '../lib/types'
import { tally } from '../lib/tally'
import { formatDateTime, fromKathmanduLocalInput, toKathmanduLocalInput } from '../lib/time'
import { downloadCsv } from '../lib/csv'

type Gate = 'loading' | 'signed-out' | 'no-access' | 'ok' | 'unconfigured'

export default function Organiser() {
  const [backend, setBackend] = useState<Backend | null>(null)
  const [gate, setGate] = useState<Gate>('loading')
  const [session, setSession] = useState<OrganiserSession | null>(null)

  const check = useCallback(async (b: Backend) => {
    const s = await b.organiserSession()
    setSession(s)
    if (!s || s.anonymous) return setGate('signed-out')
    setGate((await b.isOrganiser()) ? 'ok' : 'no-access')
  }, [])

  useEffect(() => {
    document.title = 'Organiser dashboard · Briz Christmas'
    let off = () => {}
    getBackend().then((b) => {
      if (!b) return setGate('unconfigured')
      setBackend(b)
      check(b)
      off = b.onAuthChange(() => check(b))
    })
    return () => off()
  }, [check])

  return (
    <div className="min-h-screen bg-bg">
      <header className="hero-sky">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 py-6 sm:px-8">
          <div>
            <p className="text-[14px] text-ice">Briz Christmas Get-Together</p>
            <h1 className="text-[30px] text-white sm:text-[36px]">Organiser dashboard</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-white">
            {gate === 'ok' && session?.email && <span className="text-[14px] text-ice">{session.email}</span>}
            <Link to="/" className="btn btn-ghost btn-sm text-white">RSVP page</Link>
            {(gate === 'ok' || gate === 'no-access') && (
              <button type="button" className="btn btn-light btn-sm" onClick={async () => { await backend?.signOut(); check(backend!) }}>
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8">
        {gate === 'loading' && <p className="text-muted">Checking your sign-in…</p>}
        {gate === 'unconfigured' && <p role="alert">Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p>}
        {gate === 'signed-out' && backend && <SignIn backend={backend} />}
        {gate === 'no-access' && (
          <div role="alert" className="card max-w-lg p-6">
            <h2 className="text-[28px]">You don’t have access</h2>
            <p className="mt-2 text-muted">
              {session?.email ? <>You’re signed in as <strong className="text-ink">{session.email}</strong>, which isn’t on the organisers list.</> : 'This account isn’t on the organisers list.'}{' '}
              Ask an organiser to add your email, or sign out and try another address.
            </p>
          </div>
        )}
        {gate === 'ok' && backend && <Dashboard backend={backend} />}
      </main>
    </div>
  )
}

function SignIn({ backend }: { backend: Backend }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter your email.')
    if (!password) return setError('Please enter your password.')
    setError('')
    setBusy(true)
    try {
      await backend.signIn(email.trim(), password)
      // onAuthChange re-checks access and opens the dashboard
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card max-w-lg p-6">
      <h2 className="text-[28px]">Organiser sign-in</h2>
      <p className="mt-2 text-muted">For the organisers only.</p>
      <label htmlFor="org-email" className="mt-5 block">Email</label>
      <input id="org-email" type="email" autoComplete="username" className="field mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby="org-error" />
      <label htmlFor="org-password" className="mt-4 block">Password</label>
      <input id="org-password" type="password" autoComplete="current-password" className="field mt-1.5" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby="org-error" />
      <p id="org-error" role="alert" className="mt-1.5 min-h-[1.25rem] text-[14px] text-berry">{error}</p>
      <button className="btn btn-primary mt-3" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}

/* ── Dashboard ─────────────────────────────────────────────────────────── */

type SortKey = 'name' | 'team' | 'status' | 'food' | 'plus' | 'spend' | 'updated'

function Dashboard({ backend }: { backend: Backend }) {
  const [rows, setRows] = useState<OrganiserRow[]>([])
  const [event, setEvent] = useState<EventSettings | null>(null)
  const [error, setError] = useState('')
  const reloadTimer = useRef<number | undefined>(undefined)

  const reload = useCallback(async () => {
    try {
      const [r, e] = await Promise.all([backend.loadAll(), backend.loadEvent()])
      setRows(r)
      setEvent(e)
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }, [backend])

  useEffect(() => {
    reload()
    const off = backend.subscribeOrganiser({
      changed: () => {
        window.clearTimeout(reloadTimer.current)
        reloadTimer.current = window.setTimeout(reload, 300)
      },
      event: (e) => setEvent(e),
    })
    return () => {
      off()
      window.clearTimeout(reloadTimer.current)
    }
  }, [backend, reload])

  const t = tally(rows)
  const attending = rows.filter((r) => r.status !== 'no')
  const spend = (Object.keys(SPEND_LABEL) as Spend[]).map((k) => ({
    k, n: attending.filter((r) => r.rsvp_private?.spend_range === k).length,
  }))
  const maxSpend = Math.max(1, ...spend.map((s) => s.n))
  const notes = rows.filter((r) => r.rsvp_private?.note)
  const songs = rows.filter((r) => r.song).map((r) => `${r.song} (${r.name})`)

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="card border-berry/40 p-4">Couldn’t load replies: {error}. <button className="underline" onClick={reload}>Retry</button></p>}

      <section aria-label="Headline numbers" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat big label="People to book for" value={t.bookFor} hint="Coming + plus-ones, and half of maybes (rounded up)" />
        <Stat label="Coming" value={t.yes} hint={`${t.comingPeople} incl. plus-ones`} />
        <Stat label="Maybe" value={t.maybe} hint={`${t.maybePeople} incl. plus-ones`} />
        <Stat label="Can’t make it" value={t.no} />
        <Stat label="Plus-ones" value={t.plusOnes} />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5" aria-labelledby="spend-h">
          <h2 id="spend-h" className="text-[24px]">Spending ranges</h2>
          <p className="text-[14px] text-muted">Coming or maybe, {attending.length} replies. Private to organisers.</p>
          <ul className="mt-4 list-none space-y-3 p-0">
            {spend.map(({ k, n }) => (
              <li key={k}>
                <div className="flex justify-between text-[15px]"><span>{SPEND_LABEL[k]}</span><span className="">{n}</span></div>
                <div className="mt-1 h-3 rounded-full bg-bg" aria-hidden="true">
                  <div className="h-3 rounded-full bg-blue transition-[width] duration-500" style={{ width: `${(n / maxSpend) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5" aria-labelledby="food-h">
          <h2 id="food-h" className="text-[24px]">Food counts</h2>
          <p className="text-[14px] text-muted">Including plus-ones.</p>
          <table className="mt-3 w-full text-left text-[15px]">
            <thead><tr className="text-muted"><th className="py-1">Choice</th><th className="py-1">Coming</th><th className="py-1">Maybe</th></tr></thead>
            <tbody>
              {(Object.keys(FOOD_LABEL) as (keyof typeof FOOD_LABEL)[]).map((f) => (
                <tr key={f} className="border-t border-line">
                  <td className="py-2">{FOOD_LABEL[f]}</td>
                  <td className="py-2">{t.food[f]}</td>
                  <td className="py-2 text-muted">{t.foodMaybe[f]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <RepliesTable rows={rows} onDelete={async (r) => {
        if (!confirm(`Delete the reply from ${r.name}? This removes it from the guest list and can't be undone.`)) return
        try {
          await backend.deleteRsvp(r.user_id)
          setRows((rs) => rs.filter((x) => x.user_id !== r.user_id))
        } catch (err) {
          alert(`Couldn't delete: ${(err as Error).message}`)
        }
      }} />

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5" aria-labelledby="notes-h">
          <h2 id="notes-h" className="text-[24px]">Allergies and notes</h2>
          {notes.length === 0 ? <p className="mt-2 text-muted">None yet.</p> : (
            <ul className="mt-3 list-none space-y-2 p-0">
              {notes.map((r) => (
                <li key={r.user_id} className="rounded-xl bg-bg p-3"><strong>{r.name}</strong>: {r.rsvp_private!.note}</li>
              ))}
            </ul>
          )}
        </section>
        <Playlist songs={songs} />
      </div>

      {event && <EventForm backend={backend} event={event} onSaved={setEvent} />}

      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" onClick={() => downloadCsv(rows)} disabled={!rows.length}>Download all replies (CSV)</button>
      </div>
    </div>
  )
}

function Stat({ label, value, hint, big }: { label: string; value: number; hint?: string; big?: boolean }) {
  return (
    <div className={`card p-4 ${big ? 'col-span-2 border-blue/40 sm:col-span-1' : ''}`}>
      <p className="text-[14px] text-muted">{label}</p>
      <p className={`font-display ${big ? 'text-5xl text-blue dark:text-ice' : 'text-4xl'}`}>{value}</p>
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </div>
  )
}

function Playlist({ songs }: { songs: string[] }) {
  const [copied, setCopied] = useState(false)
  const text = songs.join('\n')
  return (
    <section className="card p-5" aria-labelledby="songs-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="songs-h" className="text-[24px]">Song requests</h2>
        <button className="btn btn-ghost btn-sm text-blue dark:text-ice" disabled={!songs.length} onClick={async () => {
          await navigator.clipboard.writeText(text).catch(() => {})
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}>{copied ? 'Copied!' : 'Copy playlist'}</button>
      </div>
      {songs.length === 0 ? <p className="mt-2 text-muted">None yet.</p> : (
        <ol className="mt-3 space-y-1 pl-5">{songs.map((s, i) => <li key={i}>{s}</li>)}</ol>
      )}
    </section>
  )
}

const STATUS_ORDER: Record<Status, number> = { yes: 0, maybe: 1, no: 2 }

function RepliesTable({ rows, onDelete }: { rows: OrganiserRow[]; onDelete: (r: OrganiserRow) => void }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'updated', dir: -1 })

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const val = (r: OrganiserRow): string | number => {
      switch (sort.key) {
        case 'name': return r.name.toLowerCase()
        case 'team': return (r.team ?? '').toLowerCase()
        case 'status': return STATUS_ORDER[r.status]
        case 'food': return r.food ?? ''
        case 'plus': return r.plus_one ? 1 : 0
        case 'spend': return r.rsvp_private?.spend_range ?? ''
        case 'updated': return r.updated_at
      }
    }
    return rows
      .filter((r) => !needle || [r.name, r.team, r.plus_name, r.song, r.rsvp_private?.note].some((s) => s?.toLowerCase().includes(needle)))
      .sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir)
  }, [rows, q, sort])

  const Th = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <th scope="col" aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className="whitespace-nowrap px-3 py-2">
      <button type="button" className="inline-flex min-h-[44px] items-center gap-1 hover:underline" onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (-s.dir as 1 | -1) : 1 }))}>
        {children} <span aria-hidden="true">{sort.key === k ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  )

  return (
    <section className="card p-5" aria-labelledby="replies-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="replies-h" className="text-[24px]">Replies <span className="text-[16px] font-normal text-muted">({rows.length})</span></h2>
        <label className="w-full sm:w-72">
          <span className="sr-only">Search replies</span>
          <input type="search" className="field" placeholder="Search name, team, song, note…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-[14px]">
          <thead className="text-muted">
            <tr>
              <Th k="name">Name</Th><Th k="team">Team</Th><Th k="status">Status</Th><Th k="food">Food</Th>
              <Th k="plus">Plus-one</Th><Th k="spend">Spend</Th>
              <th scope="col" className="px-3 py-2">Song</th>
              <th scope="col" className="px-3 py-2">Notes</th>
              <th scope="col" className="px-3 py-2">Photos</th>
              <Th k="updated">Updated</Th>
              <th scope="col" className="px-3 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.user_id} className="border-t border-line align-top">
                <td className="px-3 py-2">{r.name}</td>
                <td className="px-3 py-2">{r.team}</td>
                <td className="px-3 py-2">{STATUS_LABEL[r.status]}</td>
                <td className="px-3 py-2">{r.food ? FOOD_LABEL[r.food] : '—'}</td>
                <td className="px-3 py-2">{r.plus_one ? `${r.plus_name || 'Yes'} (${r.plus_food ? FOOD_LABEL[r.plus_food] : '?'})` : '—'}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.rsvp_private?.spend_range ? SPEND_LABEL[r.rsvp_private.spend_range] : '—'}</td>
                <td className="px-3 py-2">{r.song}</td>
                <td className="max-w-[220px] px-3 py-2">{r.rsvp_private?.note}</td>
                <td className="px-3 py-2">{r.photo_ok ? 'Yes' : <strong className="text-berry">No</strong>}</td>
                <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(r.updated_at)}</td>
                <td className="px-3 py-2">
                  <button type="button" className="btn btn-sm btn-ghost text-berry" onClick={() => onDelete(r)} aria-label={`Delete reply from ${r.name}`}>Delete</button>
                </td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={11} className="px-3 py-6 text-center text-muted">No replies match.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function EventForm({ backend, event, onSaved }: { backend: Backend; event: EventSettings; onSaved: (e: EventSettings) => void }) {
  const init = () => ({
    venue_name: event.venue_name ?? '',
    venue_area: event.venue_area ?? '',
    venue_map_url: event.venue_map_url ?? '',
    photos_url: event.photos_url ?? '',
    starts_at: toKathmanduLocalInput(event.starts_at),
    ends_at: toKathmanduLocalInput(event.ends_at),
    rsvp_deadline: toKathmanduLocalInput(event.rsvp_deadline),
    rsvp_open: event.rsvp_open,
  })
  const [f, setF] = useState(init)
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'saved' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = useRef(false)

  // Follow live changes from other organisers unless this form has unsaved edits.
  useEffect(() => {
    if (!dirty.current) setF(init())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event])

  const up = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) => {
    dirty.current = true
    setF((p) => ({ ...p, [k]: v }))
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    for (const k of ['venue_map_url', 'photos_url'] as const) {
      if (f[k] && !f[k].startsWith('https://')) return setState({ kind: 'error', msg: 'Links must start with https://' })
    }
    if (f.ends_at <= f.starts_at) return setState({ kind: 'error', msg: 'The end time must be after the start time.' })
    setState({ kind: 'saving' })
    try {
      const saved = await backend.updateEvent({
        venue_name: f.venue_name.trim() || null,
        venue_area: f.venue_area.trim() || null,
        venue_map_url: f.venue_map_url.trim() || null,
        photos_url: f.photos_url.trim() || null,
        starts_at: fromKathmanduLocalInput(f.starts_at),
        ends_at: fromKathmanduLocalInput(f.ends_at),
        rsvp_deadline: fromKathmanduLocalInput(f.rsvp_deadline),
        rsvp_open: f.rsvp_open,
      })
      dirty.current = false
      onSaved(saved)
      setState({ kind: 'saved' })
    } catch (err) {
      setState({ kind: 'error', msg: (err as Error).message })
    }
  }

  const input = (k: 'venue_name' | 'venue_area' | 'venue_map_url' | 'photos_url', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`ev-${k}`} className="mb-1.5 block">{label}</label>
      <input id={`ev-${k}`} className="field" value={f[k]} onChange={(e) => up(k, e.target.value)} {...props} />
    </div>
  )
  const dt = (k: 'starts_at' | 'ends_at' | 'rsvp_deadline', label: string) => (
    <div>
      <label htmlFor={`ev-${k}`} className="mb-1.5 block">{label} <span className="text-[14px] font-normal text-muted">(Kathmandu)</span></label>
      <input id={`ev-${k}`} type="datetime-local" className="field" value={f[k]} onChange={(e) => up(k, e.target.value)} required />
    </div>
  )

  return (
    <form onSubmit={save} className="card p-5" aria-labelledby="ev-h">
      <h2 id="ev-h" className="text-[24px]">Event settings</h2>
      <p className="text-[14px] text-muted">Guests see changes live, without reloading. Setting a venue plays the reveal once for each guest.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {input('venue_name', 'Venue name', { maxLength: 80 })}
        {input('venue_area', 'Area', { maxLength: 80 })}
        {input('venue_map_url', 'Google Maps link', { type: 'url', placeholder: 'https://maps.app.goo.gl/…' })}
        {input('photos_url', 'Photos link (shown after the party)', { type: 'url', placeholder: 'https://…' })}
        {dt('starts_at', 'Starts')}
        {dt('ends_at', 'Ends')}
        {dt('rsvp_deadline', 'RSVP deadline')}
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 self-end">
          <input type="checkbox" className="h-5 w-5 accent-[var(--blue)]" checked={f.rsvp_open} onChange={(e) => up('rsvp_open', e.target.checked)} />
          <span className="">RSVPs open</span>
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={state.kind === 'saving'}>{state.kind === 'saving' ? 'Saving…' : 'Save event settings'}</button>
        <p aria-live="polite" className={state.kind === 'error' ? ' text-berry' : 'text-pine-ink'}>
          {state.kind === 'saved' && 'Saved. Guests will see it right away.'}
          {state.kind === 'error' && state.msg}
        </p>
      </div>
    </form>
  )
}
