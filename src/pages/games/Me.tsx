import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { claim, loadMe, loadRoster, saveToken, savedToken, watchGames, type MyState, type RosterEntry } from '../../lib/games/api'
import { ordinal } from '../../lib/games/logic'
import { Snow } from '../../components/Snow'
import { HIDDEN_MESSAGE, RevealStage, TeamChip, roundLabel, useRevealTimer, useServerOffset } from '../../components/games/ui'

/**
 * Player page.
 *   /me          the shared link (one QR for everyone): pick your name once; this phone remembers you
 *   /me/<token>  your personal page
 */
export default function Me() {
  const { token } = useParams()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'My score · Briz Christmas'
    if (!token) {
      const t = savedToken()
      if (t) navigate(`/me/${t}`, { replace: true })
    }
  }, [token, navigate])

  return (
    <div className="hero-sky relative min-h-screen overflow-x-hidden text-white">
      <Snow />
      <div className="relative z-[2] mx-auto max-w-[480px] px-4 pb-10 pt-5">
        <p className="text-[14px] text-ice">Briz Christmas Games</p>
        {!supabase ? (
          <p className="mt-6">Scores aren’t connected yet.</p>
        ) : token ? (
          <PlayerView token={token} />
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
    return watchGames(supabase!, refresh)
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
    <main className="mt-3">
      <h1 className="text-[38px] leading-tight">Who are you?</h1>
      <p className="mt-1 text-ice">Pick your name once. This phone will remember you.</p>

      {chosen ? (
        <div className="card mt-5 p-5 text-ink">
          <p className="text-[20px]">You’re <strong className="font-medium">{chosen.name}</strong>?</p>
          <p className="mt-1 text-[15px] text-muted">Your score and your secret mission will open on this phone. Only pick your own name.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>{busy ? 'One moment…' : 'Yes, that’s me'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setChosen(null)}>Back</button>
          </div>
        </div>
      ) : (
        <>
          <label htmlFor="me-search" className="sr-only">Search your name</label>
          <input id="me-search" className="field mt-5 !bg-white !text-ink" placeholder="Search your name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
          {error && <p role="alert" className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-[15px]">{error}</p>}
          {!roster && !error && <p className="mt-4 text-ice">Loading names…</p>}
          {roster && roster.length === 0 && <p className="mt-4 text-ice">No players yet. Check back once the games start.</p>}
          <ul className="mt-3 grid gap-2">
            {shown.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={r.claimed}
                  onClick={() => { setError(''); setChosen(r) }}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-white/12 px-4 text-left text-[17px] transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>{r.name}</span>
                  {r.claimed && <span className="text-[13px] text-ice">taken</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}

/* ── Personal page ───────────────────────────────────────────────────────── */

function PlayerView({ token }: { token: string }) {
  const navigate = useNavigate()
  const [me, setMe] = useState<MyState | null | undefined>(undefined) // undefined = loading, null = unknown link
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const m = await loadMe(supabase!, token)
      setMe(m)
      setFailed(false)
      if (m) saveToken(token)
    } catch {
      setFailed(true)
    }
  }, [token])

  useEffect(() => {
    refresh()
    return watchGames(supabase!, refresh)
  }, [refresh])

  const pub = me?.public ?? null
  const offset = useServerOffset(pub)
  useRevealTimer(pub, offset, refresh)

  if (me === undefined) return <p className="mt-6 text-ice">{failed ? 'Can’t reach the scores. Retrying…' : 'Loading…'}</p>

  if (me === null) {
    return (
      <main className="card mt-6 p-6 text-ink" role="alert">
        <h1 className="text-[30px]">Link not recognised</h1>
        <p className="mt-2 text-muted">This score link doesn’t match any player. It may have been reset by an organiser.</p>
        <button
          type="button"
          className="btn btn-primary mt-4"
          onClick={() => { if (savedToken() === token) saveToken(null); navigate('/me', { replace: true }) }}
        >
          Pick your name
        </button>
      </main>
    )
  }

  const s = me.score
  const reveal = pub!.reveal
  const revealing = reveal && reveal.stage < 4

  return (
    <main className="mt-2">
      <h1 className="text-[38px] leading-tight">Hi {me.player.name.split(' ')[0]}!</h1>
      {roundLabel(pub!) && <p className="mt-1 text-ice">{roundLabel(pub!)}</p>}

      {/* Score */}
      <section className="mt-5 rounded-[22px] bg-white/12 p-5" aria-live="polite">
        {revealing ? (
          <div className="py-2"><RevealStage reveal={reveal} size="phone" /></div>
        ) : reveal?.stage === 4 && s ? (
          <div className="text-center">
            <p className="text-ice">Final result</p>
            <p className="mt-1 text-[44px] leading-none" style={{ fontFamily: 'var(--font-display)' }}>
              You finished {s.tied ? 'tied ' : ''}{ordinal(s.rank)}
            </p>
            <p className="mt-2 text-ice">{s.points} points · {s.of} players</p>
          </div>
        ) : s ? (
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[64px] font-medium leading-none tabular-nums">{s.points}</p>
              <p className="mt-1 text-ice">points</p>
            </div>
            <div className="text-right">
              <p className="text-[28px] leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                {s.tied ? 'Tied ' : ''}{ordinal(s.rank)} <span className="text-[18px] text-ice">of {s.of}</span>
              </p>
              <p className="text-[15px] text-ice">{gapText(s)}</p>
            </div>
          </div>
        ) : me.player.left_early ? (
          <p>Thanks for playing! Your points are safe for the final reveal.</p>
        ) : (
          <p className="text-[22px] leading-snug" style={{ fontFamily: 'var(--font-display)' }}>{HIDDEN_MESSAGE}</p>
        )}
      </section>

      {/* Team */}
      {me.team && !revealing && (
        <section className="mt-4 rounded-[22px] bg-white/12 p-5">
          <div className="flex items-center gap-3">
            <p className="text-ice">Your team</p>
            <TeamChip index={me.team.index} label={me.team.label} className="min-h-[30px] text-[16px]" />
          </div>
          <p className="mt-2 text-[17px] leading-snug">{me.team.mates.length ? `With ${listJoin(me.team.mates)}` : 'Just you!'}</p>
        </section>
      )}

      {/* Secret mission */}
      {me.task.text && (
        <section className="card mt-4 p-5 text-ink">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[24px]">Secret mission</h2>
            <span className={`rounded-full px-3 py-0.5 text-[13px] font-medium ${me.task.filmed ? 'bg-gold text-[#3a2a00]' : me.task.done ? 'bg-pine text-white' : 'bg-bg text-muted'}`}>
              {me.task.filmed ? 'Filmed!' : me.task.done ? 'Completed' : 'Not yet'}
            </span>
          </div>
          <p className="mt-2 text-[17px] leading-snug">{me.task.text}</p>
          <p className="mt-2 text-[14px] text-muted">Keep it secret. Tell an organiser when it’s done.</p>
        </section>
      )}

      {/* Top five */}
      {!revealing && (pub!.board || pub!.top5) && (
        <section className="mt-4 rounded-[22px] bg-white/12 p-5">
          <h2 className="text-[22px]">{pub!.board ? (reveal ? 'Final top five' : 'Top five') : 'Half-time top five'}</h2>
          <ol className="mt-2 space-y-1">
            {pub!.board
              ? pub!.board.slice(0, 5).map((r) => (
                  <li key={r.name} className="flex justify-between gap-3 text-[17px]">
                    <span className="truncate"><span className="inline-block w-8 text-ice tabular-nums">{r.rank}{r.tied ? '=' : ''}</span>{r.name}</span>
                    <span className="tabular-nums">{r.points}</span>
                  </li>
                ))
              : pub!.top5!.map((n) => <li key={n} className="text-[17px]">{n}</li>)}
          </ol>
        </section>
      )}

      <p className="mt-6 text-center text-[13px] text-ice/80">
        Not you? <Link to="/me" onClick={() => saveToken(null)} className="underline">Pick another name</Link>
      </p>
    </main>
  )
}

function gapText(s: NonNullable<MyState['score']>): string {
  if (s.rank === 1) return s.tied ? 'Sharing the lead!' : 'You’re in the lead!'
  if (s.above_rank == null || s.above_points == null) return ''
  const gap = s.above_points - s.points
  if (gap <= 0) return `Level on points with ${ordinal(s.above_rank)}`
  return `${gap} point${gap === 1 ? '' : 's'} behind ${ordinal(s.above_rank)}`
}

const listJoin = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
