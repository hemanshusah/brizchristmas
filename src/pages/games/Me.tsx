import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { claim, loadMe, loadRoster, saveToken, savedToken, watchGames, type MyState, type RosterEntry } from '../../lib/games/api'
import { ordinal } from '../../lib/games/logic'
import { Snow } from '../../components/Snow'
import { StringLights } from '../../components/StringLights'
import { HIDDEN_MESSAGE, RevealStage, useRevealTimer, useServerOffset } from '../../components/games/ui'
import { Bauble, CountUp, GiftTag, RoundGarland, SealedGift, initials, placeTone, pxUnit, teamSwatch } from '../../components/games/decor'

/**
 * Player page.
 *   /me          the shared link (one QR for everyone): pick your name once; this phone remembers you
 *   /me/<token>  your personal page
 */
export default function Me() {
  const { token } = useParams()
  const navigate = useNavigate()
  const preview = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null

  useEffect(() => {
    document.title = 'My score · Briz Christmas'
    if (!token && !preview) {
      const t = savedToken()
      if (t) navigate(`/me/${t}`, { replace: true })
    }
  }, [token, navigate, preview])

  return (
    <div className="night relative min-h-screen overflow-x-hidden">
      <StringLights />
      <Snow />
      <div className="relative z-[2] mx-auto max-w-[480px] px-5 pb-12 pt-[92px]">
        <p className="eyebrow">Briz Christmas · Games night</p>
        {!supabase && !preview ? (
          <p className="mt-6">Scores aren’t connected yet.</p>
        ) : token || preview ? (
          <PlayerView token={token ?? 'preview'} preview={preview} />
        ) : (
          <PickName />
        )}
      </div>
    </div>
  )
}

/* ── Shared link: who are you? ───────────────────────────────────────────── */

function PickName() {
  const navigate = useNavigate()
  const [roster, setRoster] = useState<RosterEntry[] | null>(null)
  const [q, setQ] = useState('')
  const [chosen, setChosen] = useState<RosterEntry | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(() => {
    loadRoster(supabase!).then(setRoster, () => setError('Can’t load the names. Check your connection and try again.'))
  }, [])
  useEffect(() => {
    refresh()
    return watchGames(supabase!, () => refresh())
  }, [refresh])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (roster ?? []).filter((r) => !s || r.name.toLowerCase().includes(s))
  }, [roster, q])

  const confirm = async () => {
    if (!chosen) return
    setBusy(true)
    setError('')
    try {
      const t = await claim(supabase!, chosen.id)
      if (!t) {
        setError(`Someone has already picked ${chosen.name} on another phone. Ask an organiser to reset it.`)
        setChosen(null)
        refresh()
        return
      }
      saveToken(t)
      navigate(`/me/${t}`, { replace: true })
    } catch {
      setError('That didn’t work. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <h1 className="font-display mt-1 text-[46px] italic leading-[0.95]">Who are <span className="foil">you?</span></h1>
      <p className="mt-2 text-ice">Find your name and tap it. This phone will remember you all night.</p>

      <AnimatePresence mode="wait">
        {chosen ? (
          <motion.div key="confirm" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="paper mt-6 rounded-[20px] p-6 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1747b8] font-display text-[28px] text-white">{initials(chosen.name)}</span>
            <p className="font-display mt-3 text-[30px] italic leading-tight">You’re {chosen.name}?</p>
            <p className="mt-1 text-[15px] text-[#5b6580]">Your score and your secret mission open on this phone. Only pick your own name!</p>
            <div className="mt-5 grid gap-2">
              <button type="button" className="btn btn-primary !min-h-[52px]" onClick={confirm} disabled={busy}>{busy ? 'One moment…' : 'Yes, that’s me'}</button>
              <button type="button" className="btn !min-h-[48px] text-[#1747b8]" onClick={() => setChosen(null)}>Not me, go back</button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="relative mt-6">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5b6580]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              <label htmlFor="me-search" className="sr-only">Search your name</label>
              <input id="me-search" className="field !rounded-full !border-0 !bg-[#fbf6ea] !pl-11 !text-[#1b2440]" placeholder="Search your name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
            </div>
            {error && <p role="alert" className="mt-3 rounded-xl border border-berry/40 bg-berry/15 px-4 py-2.5 text-[15px]">{error}</p>}
            {!roster && !error && <p className="mt-5 text-ice">Fetching the guest list…</p>}
            {roster && roster.length === 0 && <p className="mt-5 text-ice">No players yet. Check back once the games begin.</p>}
            <ul className="mt-4 grid grid-cols-2 gap-2.5">
              {shown.map((r, i) => (
                <li key={r.id}>
                  <button type="button" disabled={r.claimed} onClick={() => { setError(''); setChosen(r) }}
                    className="flex min-h-[56px] w-full items-center gap-2.5 rounded-2xl border border-white/12 bg-white/[.06] px-3 text-left text-[15.5px] leading-tight transition hover:bg-white/[.12] active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-40">
                    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-[12.5px] font-medium"
                      style={{ background: teamSwatch(i).bg, color: teamSwatch(i).fg }}>{initials(r.name)}</span>
                    <span className="min-w-0">
                      <span className="block truncate">{r.name}</span>
                      {r.claimed && <span className="block text-[11.5px] tracking-wide text-ice">taken</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

/* ── Personal page ───────────────────────────────────────────────────────── */

function PlayerView({ token, preview }: { token: string; preview: string | null }) {
  const navigate = useNavigate()
  const [me, setMe] = useState<MyState | null | undefined>(undefined) // undefined = loading, null = unknown link
  const [failed, setFailed] = useState(false)
  const version = useRef(-1)

  const refresh = useCallback(async (v?: number) => {
    if (v != null && v <= version.current) return
    try {
      const m = await loadMe(supabase!, token)
      if (m) version.current = m.public.version
      setMe(m)
      setFailed(false)
      if (m) saveToken(token)
    } catch {
      setFailed(true)
    }
  }, [token])

  useEffect(() => {
    if (import.meta.env.DEV && preview) {
      import('../../lib/games/preview').then((m) => setMe(m.previewMe(preview)))
      return
    }
    refresh()
    return watchGames(supabase!, refresh)
  }, [refresh, preview])

  const pub = me?.public ?? null
  const offset = useServerOffset(pub)
  const forceRefresh = useCallback(() => refresh(), [refresh])
  useRevealTimer(preview ? null : pub, offset, forceRefresh)

  if (me === undefined) return <p className="mt-6 text-ice">{failed ? 'Can’t reach the scores. Retrying…' : 'Finding your page…'}</p>

  if (me === null) {
    return (
      <main className="paper mt-6 rounded-[20px] p-6" role="alert">
        <h1 className="font-display text-[34px] italic leading-tight">Link not recognised</h1>
        <p className="mt-2 text-[#5b6580]">This score link doesn’t match any player. It may have been reset by an organiser.</p>
        <button type="button" className="btn btn-primary mt-5"
          onClick={() => { if (savedToken() === token) saveToken(null); navigate('/me', { replace: true }) }}>
          Pick your name
        </button>
      </main>
    )
  }

  const s = me.score
  const p = pub!
  const reveal = p.reveal
  const revealing = reveal && reveal.stage < 4
  const done = p.rounds_total - p.rounds_left
  const live = p.current?.status === 'live' && !!p.current.scored
  const first = me.player.name.split(' ')[0]

  return (
    <main>
      <h1 className="font-display mt-1 text-[46px] italic leading-[0.95]">Hi, <span className="foil">{first}</span></h1>
      {p.current && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[.06] px-3.5 py-1 text-[14px]">
          {p.current.status === 'live' && <span className="pulse-glow inline-block h-2 w-2 rounded-full bg-berry" />}
          {p.current.status === 'live' ? 'Now playing' : 'Up next'} · {p.current.name}
        </p>
      )}
      {p.rounds_total > 0 && <div className="mt-5"><RoundGarland total={p.rounds_total} done={done} live={live} u={pxUnit} /></div>}

      {/* Score */}
      <section className="mt-2 rounded-[24px] border border-white/10 bg-white/[.05] px-5 py-6" aria-live="polite">
        {revealing ? (
          <RevealStage reveal={reveal} size="phone" />
        ) : reveal?.stage === 4 && s ? (
          <div className="flex flex-col items-center text-center">
            <Bauble tone={s.rank <= 3 ? placeTone(s.rank) : 'blue'} width="110px" drop={0.4}>
              <span className="font-display text-[44px] leading-none" style={{ color: s.rank <= 3 ? '#3a2a00' : '#fff' }}>{s.rank}</span>
            </Bauble>
            <p className="eyebrow mt-3">Final result</p>
            <p className="font-display text-[38px] italic leading-tight">You finished {s.tied ? 'tied ' : ''}<span className="foil">{ordinal(s.rank)}</span></p>
            <p className="mt-1 text-ice">{s.points} points · {s.of} players. What a night!</p>
          </div>
        ) : s ? (
          <div className="flex items-center gap-5">
            <Bauble tone={s.rank <= 3 ? placeTone(s.rank) : 'blue'} width="96px" drop={0.35}>
              <span className="font-display leading-none" style={{ fontSize: s.rank > 9 ? 32 : 40, color: s.rank <= 3 ? '#3a2a00' : '#fff' }}>{s.rank}</span>
            </Bauble>
            <div className="min-w-0">
              <p className="eyebrow">{s.tied ? 'Tied ' : ''}{ordinal(s.rank)} of {s.of}</p>
              <p className="font-display text-[64px] leading-[0.9] tabular-nums"><CountUp value={s.points} /><span className="ml-1.5 text-[22px] italic text-ice">pts</span></p>
              <p className="mt-1.5 text-[15px] text-ice">{gapText(s)}</p>
            </div>
          </div>
        ) : me.player.left_early ? (
          <p className="font-display text-[26px] italic leading-snug">Thanks for playing! Your points are safe for the final reveal.</p>
        ) : (
          <div className="flex flex-col items-center text-center">
            <SealedGift width="128px" />
            <p className="eyebrow mt-3">Sealed until the reveal</p>
            <p className="font-display mt-1 text-[25px] italic leading-snug">{HIDDEN_MESSAGE}</p>
          </div>
        )}
      </section>

      {/* Team */}
      {me.team && !revealing && (
        <section className="mt-6">
          <h2 className="font-display mb-2.5 text-[26px] italic">{p.current?.status === 'live' ? 'Your team now' : 'Your next team'}</h2>
          <GiftTag index={me.team.index} label={me.team.label} members={[first, ...me.team.mates]} highlight={first} u={(n) => pxUnit(n * 1.1)} />
        </section>
      )}

      {/* Secret mission */}
      {me.task.text && <Mission task={me.task} />}

      {/* Top five */}
      {!revealing && (p.board?.some((r) => r.points > 0) || p.top5) && (
        <section className="mt-6">
          <h2 className="font-display mb-2 text-[26px] italic">{p.board ? (reveal ? 'Final top five' : 'Top five') : 'Half-time top five'}</h2>
          <ol className="rounded-[20px] border border-white/10 bg-white/[.05] px-4 py-2">
            {p.board
              ? p.board.slice(0, 5).map((r) => (
                  <li key={r.name} className="flex min-h-[44px] items-baseline gap-2.5 text-[16.5px]">
                    <span className="font-display w-6 flex-none text-right text-[19px]" style={{ color: r.rank === 1 ? '#efbd45' : r.rank === 2 ? '#d5deef' : r.rank === 3 ? '#d8894a' : 'var(--ice)' }}>{r.rank}</span>
                    <span className={`truncate ${r.name === me.player.name ? 'font-medium' : ''}`}>{r.name}</span>
                    <span className="leader" aria-hidden="true" />
                    <span className="tabular-nums">{r.points}</span>
                  </li>
                ))
              : p.top5!.map((n) => (
                  <li key={n} className="flex min-h-[44px] items-center gap-2.5 text-[16.5px]"><span className="text-gold">✦</span>{n}</li>
                ))}
          </ol>
          {!p.board && <p className="mt-1.5 text-[13.5px] text-ice">In no particular order of points.</p>}
        </section>
      )}

      <p className="mt-10 text-center text-[13.5px] text-ice/80">
        <Link to="/games" className="underline underline-offset-4">See the full leaderboard</Link>
        <span className="mx-2 opacity-50">·</span>
        <Link to="/me" onClick={() => saveToken(null)} className="underline underline-offset-4">Not {first}?</Link>
      </p>
    </main>
  )
}

/** The secret mission arrives sealed, so nobody reads it over your shoulder. Tap to open. */
function Mission({ task }: { task: MyState['task'] }) {
  const [open, setOpen] = useState(false)
  const stamp = task.filmed ? { text: 'Filmed!', color: '#b9851c' } : task.done ? { text: 'Completed', color: '#1f8a5b' } : null
  return (
    <section className="mt-6">
      <h2 className="font-display mb-2.5 text-[26px] italic">Secret mission</h2>
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <motion.button key="sealed" type="button" onClick={() => setOpen(true)} exit={{ opacity: 0, scale: 0.96 }}
            className="paper relative block w-full overflow-hidden rounded-[18px] text-left" style={{ aspectRatio: '16 / 9' }}
            aria-label="Open your secret mission">
            <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0 L160 104 L320 0" fill="#f1e8d2" stroke="#e2d5b5" strokeWidth="1.5" />
              <path d="M0 180 L132 88 M320 180 L188 88" stroke="#e8dcc0" strokeWidth="1.5" fill="none" />
            </svg>
            <span className="absolute left-1/2 top-[57.8%] flex h-[58px] w-[58px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-display text-[26px] italic text-[#ffd6db]"
              style={{ background: 'radial-gradient(circle at 35% 30%, #e85a6a, #a8202f 70%)', boxShadow: '0 3px 8px rgba(120,20,30,.45), inset 0 0 0 4px rgba(255,255,255,.08)' }}>B</span>
            <span className="absolute inset-x-0 bottom-3 text-center text-[12px] uppercase tracking-[.22em] text-[#8a6a1c]">Tap to open · for your eyes only</span>
            {stamp && <span className="stamp absolute right-4 top-4" style={{ color: stamp.color }}>{stamp.text}</span>}
          </motion.button>
        ) : (
          <motion.div key="open" initial={{ opacity: 0, y: 10, rotateX: -12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
            className="paper relative rounded-[18px] px-5 pb-5 pt-6">
            <p className="text-[12px] uppercase tracking-[.22em] text-[#8a6a1c]">Mission no. {task.no}</p>
            <p className="font-display mt-2 text-[25px] leading-snug">{task.text}</p>
            <div className="mt-4 flex items-end justify-between gap-3">
              <p className="text-[14px] text-[#5b6580]">Keep it quiet. Show an organiser when it’s done; a teammate filming it earns extra.</p>
              <span className="stamp flex-none" style={{ color: stamp?.color ?? '#8a93a8' }}>{stamp?.text ?? 'Not yet'}</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="mt-3 min-h-[44px] text-[14px] text-[#1747b8] underline underline-offset-4">Seal it again</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function gapText(s: NonNullable<MyState['score']>): string {
  if (s.rank === 1) return s.tied ? 'Sharing the lead. Hold on to it!' : 'You’re in the lead!'
  if (s.above_rank == null || s.above_points == null) return ''
  const gap = s.above_points - s.points
  if (gap <= 0) return `Level on points with ${ordinal(s.above_rank)}`
  return `${gap} point${gap === 1 ? '' : 's'} behind ${ordinal(s.above_rank)}`
}
