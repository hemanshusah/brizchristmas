import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Section } from '../Console'
import { supabase } from '../../../lib/supabase'
import { deleteCard, loadCards, saveCard, type CardPerson } from '../../../lib/games/api'
import { fileToCardPhoto, matchPerson } from '../../../lib/games/cards'
import { ChristmasCard } from '../../../components/games/ChristmasCard'

/** A photo or message waiting to be saved, with the person it was matched to (or picked by hand). */
interface Pending { key: string; label: string; userId: string; message?: string; photo?: string }

export default function CardsTab() {
  const sb = supabase!
  const [people, setPeople] = useState<CardPerson[] | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState<Pending[]>([])
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const photosInput = useRef<HTMLInputElement>(null)
  const packInput = useRef<HTMLInputElement>(null)

  const reload = useCallback(() => loadCards(sb).then(setPeople, (e) => setError((e as Error).message)), [sb])
  useEffect(() => { reload() }, [reload])

  const ready = people?.filter((p) => p.card?.photo && p.card?.message).length ?? 0
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (people ?? []).filter((p) => !s || p.name.toLowerCase().includes(s))
  }, [people, q])

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length || !people) return
    setError('')
    const out: Pending[] = []
    for (const f of Array.from(files)) {
      try {
        out.push({ key: `${f.name}-${f.size}`, label: f.name, userId: matchPerson(f.name, people)?.user_id ?? '', photo: await fileToCardPhoto(f) })
      } catch (e) {
        setError(`${f.name}: ${(e as Error).message}`)
      }
    }
    setPending((p) => [...p, ...out])
  }

  /** A card pack is a JSON list of { name, message?, photo? } prepared for this event. */
  const addPack = async (file: File | undefined) => {
    if (!file || !people) return
    setError('')
    try {
      const rows = JSON.parse(await file.text()) as { name: string; message?: string; photo?: string }[]
      if (!Array.isArray(rows)) throw new Error('The file is not a card list.')
      const out: Pending[] = []
      for (const [i, r] of rows.entries()) {
        // re-encode through the same shrinker as uploads, so phones load small WebP files
        const photo = r.photo?.startsWith('data:image/') ? await fileToCardPhoto(await (await fetch(r.photo)).blob()) : undefined
        out.push({ key: `pack-${i}-${r.name}`, label: r.name, userId: matchPerson(r.name, people)?.user_id ?? '', message: r.message?.trim() || undefined, photo })
      }
      setPending((p) => [...p, ...out])
    } catch (e) {
      setError(`Couldn’t read that file: ${(e as Error).message}`)
    }
  }

  const savePending = async () => {
    const todo = pending.filter((p) => p.userId)
    const dupes = todo.length - new Set(todo.map((p) => p.userId)).size
    if (dupes > 0 && !confirm(`${dupes} ${dupes === 1 ? 'person is' : 'people are'} picked twice. The last one wins. Save anyway?`)) return
    setSaving(true)
    setError('')
    let ok = 0
    for (const p of todo) {
      try {
        await saveCard(sb, p.userId, { ...(p.message !== undefined && { message: p.message }), ...(p.photo !== undefined && { photo: p.photo }) })
        ok++
      } catch (e) {
        setError(`${p.label}: ${(e as Error).message}`)
      }
    }
    setPending((list) => list.filter((p) => !p.userId))
    setNote(`Saved ${ok} card${ok === 1 ? '' : 's'}.`)
    setSaving(false)
    reload()
  }

  if (error && !people) return <p role="alert" className="rounded-xl bg-berry/10 p-4 text-berry">{error}</p>
  if (!people) return <p className="text-muted">Loading the RSVP list…</p>

  return (
    <>
      <Section title="Christmas cards">
        <p className="text-[15px]">Each person who filled the RSVP gets a personal card with their caricature and message. It opens when they log in on <strong>/me</strong> and stays on their page. Plus-ones and walk-ins don’t get one.</p>
        <p className="mt-2 text-[15px]"><strong>{ready}</strong> of {people.length} cards have a photo and a message.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <button type="button" className="btn btn-ghost" onClick={() => photosInput.current?.click()}>Add photos…</button>
          <button type="button" className="btn btn-ghost" onClick={() => packInput.current?.click()}>Import card pack…</button>
          <Link to="/masu/games/print/xmas" target="_blank" className="btn btn-primary">Print cards (A6) ↗</Link>
        </div>
        <input ref={photosInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
        <input ref={packInput} type="file" accept="application/json,.json" hidden onChange={(e) => { addPack(e.target.files?.[0]); e.target.value = '' }} />
        <p className="mt-2 text-[13.5px] text-muted">Name photo files after the person (for example <em>sumi.png</em>) and they match themselves. Cut-out PNGs with a transparent background look best.</p>
        {error && <p role="alert" className="mt-2 rounded-lg bg-berry/10 px-3 py-2 text-[14px] text-berry">{error}</p>}
        {note && !pending.length && <p role="status" className="mt-2 rounded-lg bg-pine/10 px-3 py-2 text-[14px] text-pine-ink">{note}</p>}
      </Section>

      {pending.length > 0 && (
        <Section title={`Check before saving (${pending.length})`}>
          <ul className="grid gap-2">
            {pending.map((p) => (
              <li key={p.key} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                {p.photo ? <img src={p.photo} alt="" className="h-12 w-12 flex-none rounded-lg bg-[#1747b8] object-contain" /> : <span className="h-12 w-12 flex-none rounded-lg bg-bg" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-muted">{p.label}{p.message ? ' · message' : ''}{p.photo ? ' · photo' : ''}</p>
                  <label className="sr-only" htmlFor={`pick-${p.key}`}>Who is this for?</label>
                  <select id={`pick-${p.key}`} className="field !min-h-[40px] !py-1" value={p.userId}
                    onChange={(e) => setPending((list) => list.map((x) => (x.key === p.key ? { ...x, userId: e.target.value } : x)))}>
                    <option value="">Pick a person…</option>
                    {people.map((r) => <option key={r.user_id} value={r.user_id}>{r.name}</option>)}
                  </select>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Drop ${p.label}`} onClick={() => setPending((list) => list.filter((x) => x.key !== p.key))}>✕</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primary" disabled={saving || !pending.some((p) => p.userId)} onClick={savePending}>
              {saving ? 'Saving…' : `Save ${pending.filter((p) => p.userId).length}`}
            </button>
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => setPending([])}>Discard all</button>
            {pending.some((p) => !p.userId) && <span className="text-[13.5px] text-berry">{pending.filter((p) => !p.userId).length} not matched yet</span>}
          </div>
        </Section>
      )}

      <Section title="People">
        <label htmlFor="cards-q" className="sr-only">Search</label>
        <input id="cards-q" className="field mb-3" placeholder="Search a name" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="grid gap-2">
          {shown.map((p) => (
            <PersonRow key={p.user_id} person={p} open={open === p.user_id} onToggle={() => setOpen(open === p.user_id ? null : p.user_id)} onSaved={reload} />
          ))}
        </ul>
      </Section>
    </>
  )
}

function PersonRow({ person, open, onToggle, onSaved }: { person: CardPerson; open: boolean; onToggle: () => void; onSaved: () => void }) {
  const sb = supabase!
  const c = person.card
  const [msg, setMsg] = useState(c?.message ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { setMsg(c?.message ?? '') }, [c?.message])

  const save = async (patch: { message?: string | null; photo?: string | null }) => {
    setBusy(true)
    setErr('')
    try {
      await saveCard(sb, person.user_id, patch)
      onSaved()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const missing = !c?.photo && !c?.message ? 'No card yet' : !c?.photo ? 'No photo' : !c?.message ? 'No message' : null

  return (
    <li className="rounded-xl border border-line">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2 text-left">
        {c?.photo ? <img src={c.photo} alt="" className="h-11 w-11 flex-none rounded-full bg-[#1747b8] object-cover object-top" />
          : <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-bg text-muted">{person.name.slice(0, 1)}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{person.name}</span>
          <span className={`block text-[13px] ${missing ? 'text-berry' : 'text-pine-ink'}`}>{missing ?? 'Card ready'}{person.status === 'maybe' ? ' · RSVP maybe' : ''}</span>
        </span>
        <span aria-hidden="true" className="text-muted">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line p-3 sm:grid-cols-[220px_1fr]">
          <ChristmasCard name={person.name} message={msg || null} photo={c?.photo ?? null} className="mx-auto max-w-[220px]" />
          <div>
            <label htmlFor={`msg-${person.user_id}`} className="text-[14px] font-medium">Welcome message</label>
            <textarea id={`msg-${person.user_id}`} className="field mt-1 min-h-[150px]" maxLength={2000} value={msg} onChange={(e) => setMsg(e.target.value)} />
            <p className="text-[12.5px] text-muted">{msg.length} characters{msg.length > 420 ? ' · long; the text gets small on the printed card' : ''}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || msg === (c?.message ?? '')} onClick={() => save({ message: msg.trim() || null })}>Save message</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => file.current?.click()}>{c?.photo ? 'Change photo' : 'Add photo'}</button>
              {c?.photo && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => confirm(`Remove ${person.name}’s photo?`) && save({ photo: null })}>Remove photo</button>}
              {c && <button type="button" className="btn btn-ghost btn-sm text-berry" disabled={busy}
                onClick={async () => { if (!confirm(`Delete ${person.name}’s whole card?`)) return; setBusy(true); try { await deleteCard(sb, person.user_id); onSaved() } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }}>Delete card</button>}
            </div>
            <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try { await save({ photo: await fileToCardPhoto(f) }) } catch (x) { setErr((x as Error).message) }
            }} />
            {err && <p role="alert" className="mt-2 text-[14px] text-berry">{err}</p>}
          </div>
        </div>
      )}
    </li>
  )
}
