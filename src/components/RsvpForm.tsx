import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Backend, Mine } from '../lib/backend'
import { ClosedError, OfflineError } from '../lib/backend'
import type { Food, PrivateInput, Rsvp, Spend, Status } from '../lib/types'
import { FOOD_LABEL, SPEND_LABEL } from '../lib/types'
import { formatShortDate, formatTime } from '../lib/time'
import { Burst, GiftBox } from './Celebration'
import { NoWay } from './NoWay'

interface Values {
  name: string
  team: string
  status: Status | ''
  food: Food | ''
  spend: Spend | ''
  plusOne: boolean
  plusName: string
  plusFood: Food | ''
  song: string
  note: string
  photoOk: boolean
}
type Field = 'name' | 'status' | 'food' | 'spend' | 'plusFood'

const EMPTY: Values = {
  name: '', team: '', status: '', food: '', spend: '', plusOne: false, plusName: '', plusFood: '', song: '', note: '', photoOk: true,
}

const fromMine = (m: Mine): Values => ({
  name: m.rsvp?.name ?? '',
  team: m.rsvp?.team ?? '',
  status: m.rsvp?.status ?? '',
  food: m.rsvp?.food ?? '',
  spend: m.priv?.spend_range ?? '',
  plusOne: m.rsvp?.plus_one ?? false,
  plusName: m.rsvp?.plus_name ?? '',
  plusFood: m.rsvp?.plus_food ?? '',
  song: m.rsvp?.song ?? '',
  note: m.priv?.note ?? '',
  photoOk: m.rsvp?.photo_ok ?? true,
})

const STATUS_OPTS: { v: Status; label: string }[] = [
  { v: 'yes', label: 'Yes, count me in' },
  { v: 'maybe', label: 'Maybe' },
  { v: 'no', label: "Can't make it" },
]
const FOOD_OPTS = (Object.keys(FOOD_LABEL) as Food[]).map((v) => ({ v, label: FOOD_LABEL[v] }))
const SPEND_OPTS = (Object.keys(SPEND_LABEL) as Spend[]).map((v) => ({ v, label: SPEND_LABEL[v] }))


function validate(v: Values): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {}
  if (!v.name.trim()) e.name = 'Please add your name.'
  if (!v.status) e.status = 'Please let us know if you can join.'
  if (v.status === 'yes' || v.status === 'maybe') {
    if (!v.food) e.food = 'Please pick a food preference so we can brief the venue.'
    if (!v.spend) e.spend = 'Please pick a comfortable spend so we can choose the right place.'
    if (v.plusOne && !v.plusFood) e.plusFood = "Please pick your plus-one's food preference."
  }
  return e
}

function Pills<T extends string>({
  name, legend, hint, options, value, onChange, error, required,
}: {
  name: Field
  legend: string
  hint?: string
  options: { v: T; label: string }[]
  value: T | ''
  onChange: (v: T) => void
  error?: string
  required?: boolean
}) {
  const hintId = hint ? `${name}-hint` : undefined
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={[hintId, `${name}-error`].filter(Boolean).join(' ')} aria-invalid={error ? true : undefined} data-field={name}>
      <legend className="mb-2 p-0">
        {legend}
        {required && <span className="sr-only"> (required)</span>}
      </legend>
      {hint && <p id={hintId} className="-mt-1 mb-2 text-[14px] text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.v} className="pill">
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      <ErrorText id={`${name}-error`} msg={error} />
    </fieldset>
  )
}

function ErrorText({ id, msg }: { id: string; msg?: string }) {
  return (
    <p id={id} aria-live="polite" className="mt-1.5 min-h-0 text-[14px] text-berry">
      {msg}
    </p>
  )
}

function Collapse({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
          style={{ overflow: 'hidden' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const Label = ({ htmlFor, children, optional }: { htmlFor: string; children: ReactNode; optional?: boolean }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block">
    {children} {optional && <span className="text-[14px] font-normal text-muted">(optional)</span>}
  </label>
)

export function RsvpForm({
  backend,
  mine,
  open,
  deadline,
  onSaved,
}: {
  backend: Backend | null
  mine: Mine | null
  open: boolean
  deadline: string
  onSaved: (r: Rsvp, userId: string, priv: PrivateInput) => void
}) {
  const [v, setV] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<{ kind: 'offline' | 'closed' | 'other'; msg: string } | null>(null)
  const [done, setDone] = useState<Rsvp | null>(null)
  const [dupe, setDupe] = useState(false)
  const [noWay, setNoWay] = useState(false)
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null)
  const touched = useRef(false)
  const busy = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const returning = Boolean(mine?.rsvp)

  // Pre-fill once this browser's reply has loaded (unless they already started typing).
  useEffect(() => {
    if (mine?.rsvp && !touched.current) setV(fromMine(mine))
  }, [mine])

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    touched.current = true
    setV((p) => ({ ...p, [k]: val }))
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }))
    if (k === 'plusOne' && !val) setErrors((e) => ({ ...e, plusFood: undefined }))
  }

  const attending = v.status === 'yes' || v.status === 'maybe'

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (busy.current || !open) return
    const errs = validate(v)
    setErrors(errs)
    const first = (['name', 'status', 'food', 'spend', 'plusFood'] as Field[]).find((f) => errs[f])
    if (first) {
      const el =
        formRef.current?.querySelector<HTMLElement>(`#f-${first}`) ??
        formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"] input`)
      el?.scrollIntoView({ block: 'center', behavior: document.documentElement.classList.contains('motion-off') ? 'auto' : 'smooth' })
      el?.focus({ preventScroll: true })
      return
    }
    if (!backend) {
      setSubmitError({ kind: 'offline', msg: "We can't reach the guest list right now." })
      return
    }

    busy.current = true
    setSaving(true)
    setSubmitError(null)
    try {
      const no = v.status === 'no'
      const priv: PrivateInput = { spend_range: no ? null : (v.spend as Spend), note: no ? null : v.note.trim() || null }
      const { rsvp, duplicate } = await backend.submit(
        {
          name: v.name.trim(),
          team: v.team.trim() || null,
          status: v.status as Status,
          food: no ? null : (v.food as Food),
          plus_one: no ? false : v.plusOne,
          plus_name: no || !v.plusOne ? null : v.plusName.trim() || null,
          plus_food: no || !v.plusOne ? null : (v.plusFood as Food),
          song: no ? null : v.song.trim() || null,
          photo_ok: v.photoOk,
        },
        priv,
      )
      setDupe(duplicate)
      if (no) setV((p) => ({ ...EMPTY, name: p.name, team: p.team, status: 'no', photoOk: p.photoOk }))
      onSaved(rsvp, rsvp.user_id, priv)
      const r = buttonRef.current?.getBoundingClientRect()
      if (r) setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
      setDone(rsvp)
      touched.current = false
    } catch (err) {
      if (err instanceof ClosedError) {
        setSubmitError({ kind: 'closed', msg: 'RSVPs have closed, so we couldn’t save this. Please message the organisers for late changes.' })
      } else if (err instanceof OfflineError || (err instanceof TypeError && /fetch/i.test(err.message))) {
        setSubmitError({ kind: 'offline', msg: 'We couldn’t reach the guest list just now. Your answers are still here.' })
      } else {
        setSubmitError({ kind: 'other', msg: (err as Error).message || 'Something went wrong while saving.' })
      }
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <section id="rsvp" aria-labelledby="rsvp-heading" className="card scroll-mt-6 p-5 sm:p-7">
      {burst && <Burst x={burst.x} y={burst.y} onDone={() => setBurst(null)} />}
      {noWay && (
        <NoWay
          onClose={() => {
            setNoWay(false)
            // straight back to the same question
            const first = formRef.current?.querySelector<HTMLInputElement>('input[name="status"]')
            first?.focus({ preventScroll: true })
            first?.closest('[data-field]')?.scrollIntoView({ block: 'center' })
          }}
        />
      )}
      <h2 id="rsvp-heading" tabIndex={-1} className="text-[30px] outline-none sm:text-[34px]">
        {done ? (done.status === 'no' ? 'Thanks for letting us know' : 'You’re on the list') : returning ? `Welcome back, ${mine!.rsvp!.name}` : 'Will you join us?'}
      </h2>

      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="mt-4"
          >
            <div className="flex items-start gap-4 rounded-2xl bg-bg p-4">
              <GiftBox />
              <div>
                <p className="">
                  {done.status === 'yes' && `See you on Friday, ${done.name}!`}
                  {done.status === 'maybe' && `Thanks, ${done.name}. We hope you can make it!`}
                  {done.status === 'no' && `We'll miss you, ${done.name}.`}
                </p>
                <p className="mt-1 text-[15px] text-muted">
                  {done.status === 'no'
                    ? 'If plans change, you can update your reply.'
                    : `${done.food ? FOOD_LABEL[done.food] : ''}${done.plus_one ? ` · bringing ${done.plus_name || 'a plus-one'}` : ''}${done.song ? ` · 🎵 ${done.song}` : ''}`}
                </p>
                <p className="mt-1 text-[14px] text-muted">You can edit your reply until {formatShortDate(deadline)}, {formatTime(deadline)}.</p>
              </div>
            </div>
            {dupe && done && (
              <p className="mt-3 rounded-xl border border-line p-3 text-[15px]">
                Looks like you may have replied from another device; the organisers can tidy duplicates.
              </p>
            )}
            <button type="button" className="btn btn-ghost btn-sm mt-4 text-blue dark:text-ice" onClick={() => setDone(null)}>
              Edit my reply
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            ref={formRef}
            noValidate
            onSubmit={submit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-4"
          >
            {!open && (
              <p className="mb-5 rounded-xl border border-line bg-bg p-3 text-[15px]">
                <strong>RSVPs are closed.</strong> For late changes, please message the organisers.
              </p>
            )}
            {returning && open && <p className="-mt-2 mb-5 text-muted">Here’s your reply. Change anything and press update.</p>}

            <fieldset disabled={!open || saving} className="m-0 min-w-0 space-y-5 border-0 p-0">
              <div>
                <Label htmlFor="f-name">Your name</Label>
                <input
                  id="f-name" className="field" maxLength={60} autoComplete="name" required
                  value={v.name} onChange={(e) => set('name', e.target.value)}
                  aria-invalid={errors.name ? true : undefined} aria-describedby="name-error"
                />
                <ErrorText id="name-error" msg={errors.name} />
              </div>

              <div>
                <Label htmlFor="f-team" optional>Team</Label>
                <input
                  id="f-team" className="field" maxLength={40} autoComplete="organization-title"
                  placeholder="Design, Sales, Engineering…" value={v.team} onChange={(e) => set('team', e.target.value)}
                />
              </div>

              <Pills name="status" legend="Will you join us?" required options={STATUS_OPTS} value={v.status} onChange={(x) => (x === 'no' ? setNoWay(true) : set('status', x))} error={errors.status} />

              <Collapse show={v.status !== 'no'}>
                <div className="space-y-5">
                  <Pills name="food" legend="Food preference" options={FOOD_OPTS} value={v.food} onChange={(x) => set('food', x)} error={errors.food} required={attending} />

                  <Pills
                    name="spend" legend="Comfortable spend on food and drinks" options={SPEND_OPTS} value={v.spend}
                    onChange={(x) => set('spend', x)} error={errors.spend} required={attending}
                    hint="Helps us pick a place that suits everyone. Only the organisers see this."
                  />

                  <div>
                    <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                      <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-[var(--blue)]" checked={v.plusOne} onChange={(e) => set('plusOne', e.target.checked)} aria-describedby="plus-hint" />
                      <span>
                        <span className="block">I’m bringing a plus-one</span>
                        <span id="plus-hint" className="block text-[14px] text-muted">They pay for what they eat too.</span>
                      </span>
                    </label>
                    <Collapse show={v.plusOne}>
                      <div className="mt-3 space-y-5 border-l-2 border-pine/50 pl-4">
                        <div>
                          <Label htmlFor="f-plusname" optional>Plus-one’s name</Label>
                          <input id="f-plusname" className="field" maxLength={60} value={v.plusName} onChange={(e) => set('plusName', e.target.value)} />
                        </div>
                        <Pills name="plusFood" legend="Plus-one’s food preference" options={FOOD_OPTS} value={v.plusFood} onChange={(x) => set('plusFood', x)} error={errors.plusFood} required />
                      </div>
                    </Collapse>
                  </div>

                  <div>
                    <Label htmlFor="f-song" optional>One song for the party playlist</Label>
                    <input id="f-song" className="field" maxLength={80} placeholder="Song and artist" value={v.song} onChange={(e) => set('song', e.target.value)} />
                  </div>

                  <div>
                    <Label htmlFor="f-note" optional>Allergies or anything we should know</Label>
                    <textarea id="f-note" className="field min-h-[88px] resize-y" maxLength={300} value={v.note} onChange={(e) => set('note', e.target.value)} aria-describedby="note-hint" />
                    <p id="note-hint" className="mt-1 text-[14px] text-muted">Only the organisers see this.</p>
                  </div>

                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                    <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-[var(--blue)]" checked={v.photoOk} onChange={(e) => set('photoOk', e.target.checked)} />
                    <span>I’m happy to appear in photos and videos for Briz socials</span>
                  </label>
                </div>
              </Collapse>
            </fieldset>


            {submitError && (
              <div role="alert" className="mt-5 rounded-xl border border-berry/40 bg-berry/5 p-3 text-[15px]">
                <p>{submitError.msg}</p>
                {submitError.kind !== 'closed' && (
                  <button type="button" className="btn btn-ghost btn-sm mt-2 text-berry" onClick={() => submit()}>
                    Try again
                  </button>
                )}
              </div>
            )}

            {open && (
              <button ref={buttonRef} type="submit" className="btn btn-primary mt-6 w-full sm:w-auto" disabled={saving} aria-busy={saving}>
                {saving && <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                {saving ? 'Saving…' : returning ? 'Update my RSVP' : 'Send my RSVP'}
              </button>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  )
}
