import { motion, useSpring, useTransform } from 'motion/react'
import { useEffect } from 'react'
import type { Rsvp, SummaryRow } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'
import { tally } from '../lib/tally'

function Counter({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 120, damping: 20 })
  const rounded = useTransform(spring, (v) => Math.round(v))
  useEffect(() => spring.set(value), [spring, value])
  return <motion.span>{rounded}</motion.span>
}

/** Headcount only. Who replied stays private to the organisers. */
export function GuestList({
  rows,
  mine,
  loading,
  announce,
}: {
  rows: SummaryRow[]
  mine: Rsvp | null
  loading: boolean
  announce: string
}) {
  const t = tally(rows)
  const counters = [
    { label: 'Coming', sub: 'incl. plus-ones', value: t.comingPeople, tone: 'text-pine-ink' },
    { label: 'Maybe', sub: 'incl. plus-ones', value: t.maybePeople, tone: 'text-blue dark:text-ice' },
  ]

  return (
    <section aria-labelledby="guests-heading" className="card p-5 sm:p-7">
      <h2 id="guests-heading" className="text-[30px] sm:text-[34px]">Who's coming</h2>
      <p className="mt-1 text-[15px] text-muted">The headcount so far. Names stay with the organisers.</p>
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      <dl className={`mt-5 grid grid-cols-2 gap-2 sm:gap-3 ${loading ? 'animate-pulse' : ''}`} aria-busy={loading}>
        {counters.map((c) => (
          <div key={c.label} className="rounded-2xl bg-bg px-2 py-4 text-center sm:px-3">
            <dd className={`m-0 font-display text-4xl sm:text-5xl ${c.tone}`}>
              {loading ? '·' : <Counter value={c.value} />}
            </dd>
            <dt className="mt-1 text-[14px] leading-tight">{c.label}</dt>
            {c.sub && <dt className="text-[12.5px] text-muted">{c.sub}</dt>}
          </div>
        ))}
      </dl>

      {!loading && (
        <p className="mt-5 text-[15px] text-muted">
          {rows.length === 0 ? (
            'No replies yet. Be the first!'
          ) : (
            <>
              <span className="text-ink">Food for those coming</span> (incl. plus-ones): {t.food.veg} vegetarian · {t.food.nonveg} non-veg ·{' '}
              {t.food.vegan} vegan
            </>
          )}
        </p>
      )}

      {mine && (
        <p className="mt-4 rounded-xl bg-bg px-4 py-3 text-[15px]">
          Your reply is counted: <span className="text-ink">{STATUS_LABEL[mine.status]}</span>
          {mine.plus_one ? ', with a plus-one' : ''}.
        </p>
      )}
    </section>
  )
}
