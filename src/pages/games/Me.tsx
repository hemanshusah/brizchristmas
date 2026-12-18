import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { claim, loadMe, loadMyWelcome, loadRoster, saveToken, savedToken, watchGames, type MyState, type MyWelcome, type RosterEntry } from '../../lib/games/api'
import { ordinal } from '../../lib/games/logic'
import { Snow } from '../../components/Snow'
import { StringLights } from '../../components/StringLights'
import { GamesTabBar } from '../../components/games/GamesTabBar'
import { HIDDEN_MESSAGE, RevealStage, useRevealTimer, useServerOffset } from '../../components/games/ui'
import { Standings } from '../../components/games/Standings'
import { MyRounds } from '../../components/games/MyRounds'
import { MissionNudge } from '../../components/games/MissionNudge'
import { WelcomeCard } from '../../components/games/WelcomeCard'
import { useIsPhone } from '../../components/games/decor'
import { Bauble, CountUp, GiftTag, RoundGarland, SealedGift, initials, placeTone, pxUnit, teamSwatch } from '../../components/games/decor'

/**
 * Player page, on one shared link (/me) for everyone: tap your name, type the 4-digit code from
 * your card, and this phone remembers you. The page only opens on the phone that claimed it:
 * the key stays in this browser's storage and never appears in the address bar.
 * An old /me/<key> link is moved into storage and the address cleaned straight away.
 */
export default function Me() {
  const { token: urlToken } = useParams()
  const navigate = useNavigate()
  const preview = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null
  const phone = useIsPhone()
  const [token, setToken] = useState<string | null>(() => (preview ? null : urlToken ?? savedToken()))

  useEffect(() => {
    document.title = 'My score · Briz Christmas'
    if (urlToken && !preview) {
      saveToken(urlToken)
      navigate('/me', { replace: true })
    }
  }, [urlToken, navigate, preview])

  const signedIn = (t: string) => { saveToken(t); setToken(t) }
  const forget = () => { saveToken(null); setToken(null) }

  return (
    <div className="night relative min-h-screen overflow-x-hidden">
      <StringLights />
      {!phone && <Snow />}
      <div className="relative z-[2] mx-auto max-w-[480px] px-5 pb-32 pt-[92px]">
        <p className="eyebrow">Briz Christmas · Games night</p>
        {!supabase && !preview ? (
          <p className="mt-6">Scores aren’t connected yet.</p>
        ) : token || preview ? (
          <PlayerView token={token ?? 'preview'} preview={preview} onForget={forget} />
        ) : (
          <PickName onClaimed={signedIn} />
        )}
      </div>
      <GamesTabBar />
    </div>
  )
}

/* ── Shared link: who are you? ───────────────────────────────────────────── */

function PickName({ onClaimed }: { onClaimed: (token: string) => void }) {
  const [roster, setRoster] = useState<RosterEntry[] | null>(null)
  const [q, setQ] = useState('')
  const [chosen, setChosen] = useState<RosterEntry | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [codeError, setCodeError] = useState('')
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

  const pick = (r: RosterEntry | null) => { setChosen(r); setCode(''); setCodeError(''); setError('') }

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chosen || code.length !== 4) return
    setBusy(true)
    setCodeError('')
    try {
      const r = await claim(supabase!, chosen.id, code)
      if ('token' in r) return onClaimed(r.token)
      if (r.error === 'wrong_code') {
        setCode('')
        setCodeError(`That code doesn’t match. ${r.tries_left} ${r.tries_left === 1 ? 'try' : 'tries'} left.`)
        return
      }
      setError(r.error === 'taken' ? `${chosen.name} is already open on another phone. Ask an organiser to reset it.`
        : r.error === 'locked' ? `Too many wrong codes for ${chosen.name}. Ask an organiser to unlock it.`
        : 'That name isn’t on the list any more.')
      pick(null)
      refresh()
    } catch {
      setCodeError('That didn’t work. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <h1 className="font-display mt-1 text-[46px] italic leading-[0.95]">Who are <span className="foil">you?</span></h1>
      <p className="mt-2 text-ice">Tap your name, then type the code from your card. This phone remembers you all night.</p>

      <AnimatePresence mode="wait">
        {chosen ? (
          <motion.form key="confirm" onSubmit={confirm} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="paper mt-6 rounded-[20px] p-6 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1747b8] font-display text-[28px] text-white">{initials(chosen.name)}</span>
            <p className="font-display mt-3 text-[30px] italic leading-tight">Hi, {chosen.name}</p>
            <label htmlFor="me-code" className="mt-1 block text-[15px] text-[#5b6580]">Type the 4-digit code from your card</label>
            <input id="me-code" value={code} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={4} pattern="[0-9]{4}"
              aria-invalid={!!codeError} aria-describedby={codeError ? 'me-code-error' : undefined}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 4)); setCodeError('') }}
              className="mx-auto mt-3 block w-[200px] rounded-2xl border-2 border-[#d9cfb4] bg-white py-2 text-center font-display text-[40px] tracking-[.4em] text-[#1b2440] outline-none focus:border-[#1747b8]"
              style={{ paddingLeft: '.4em' }} />
            {codeError && <p id="me-code-error" role="alert" className="mt-2 text-[14.5px] font-medium text-[#b3263a]">{codeError}</p>}
            <p className="mt-3 text-[13.5px] text-[#5b6580]">No card? An organiser can tell you your code.</p>
            <div className="mt-4 grid gap-2">
              <button type="submit" className="btn btn-primary !min-h-[52px]" disabled={busy || code.length !== 4}>{busy ? 'Checking…' : 'Open my page'}</button>
              <button type="button" className="btn !min-h-[48px] text-[#1747b8]" onClick={() => pick(null)}>Not me, go back</button>
            </div>
          </motion.form>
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
                  <button type="button" disabled={r.claimed || r.locked} onClick={() => pick(r)}
                    className="flex min-h-[56px] w-full items-center gap-2.5 rounded-2xl border border-white/12 bg-white/[.06] px-3 text-left text-[15.5px] leading-tight transition hover:bg-white/[.12] active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-40">
                    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-[12.5px] font-medium"
                      style={{ background: teamSwatch(i).bg, color: teamSwatch(i).fg }}>{initials(r.name)}</span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 block break-words">{r.name}</span>
                      {(r.claimed || r.locked) && <span className="block text-[11.5px] tracking-wide text-ice">{r.claimed ? 'taken' : 'locked, ask an organiser'}</span>}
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

function PlayerView({ token, preview, onForget }: { token: string; preview: string | null; onForget: () => void }) {
  const [me, setMe] = useState<MyState | null | undefined>(undefined) // undefined = loading, null = unknown link
  const [failed, setFailed] = useState(false)
  const [missionSignal, setMissionSignal] = useState(0)
  const [welcome, setWelcome] = useState<MyWelcome | null>(null)
  const [cardOpen, setCardOpen] = useState(false)
  const version = useRef(-1)

  // The personal Christmas card: loaded once (it's large and doesn't change during the night).
  useEffect(() => {
    if (import.meta.env.DEV && preview) {
      import('../../lib/games/preview').then((m) => setWelcome(m.previewWelcome(preview)))
      return
    }
    loadMyWelcome(supabase!, token).then(setWelcome, () => setWelcome(null))
  }, [token, preview])

  const refresh = useCallback(async (v?: number) => {
    if (v != null && v <= version.current) return
    try {
      const m = await loadMe(supabase!, token)
      if (m) version.current = m.public.version
      setMe(m)
      setFailed(false)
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
        <h1 className="font-display text-[34px] italic leading-tight">This phone was signed out</h1>
        <p className="mt-2 text-[#5b6580]">An organiser reset your page, or it was opened on another phone. Pick your name and type your code again.</p>
        <button type="button" className="btn btn-primary mt-5" onClick={onForget}>Pick your name</button>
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
  const nudge = !!me.task.text && !me.task.done && !me.player.left_early && !reveal && !!p.current

  return (
    <main>
      <h1 className="font-display mt-1 text-[46px] italic leading-[0.95]">Hi, <span className="foil">{first}</span></h1>
      {p.current && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[.06] px-3.5 py-1 text-[14px]">
          {p.current.status === 'live' && <span className="pulse-glow inline-block h-2 w-2 rounded-full bg-berry" />}
          {p.current.status === 'live' ? 'Now playing' : 'Up next'} · {p.current.name}
        </p>
      )}
      {welcome && <WelcomeCard card={welcome} seenKey={preview ? 'preview' : token.slice(-12)} onOpenChange={setCardOpen} />}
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
              {s.paused && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[12.5px] text-gold">
                  <span aria-hidden="true">❚❚</span> Paused · last {(p.paused_rounds ?? 2) === 1 ? 'round' : `${p.paused_rounds ?? 2} rounds`} secret
                </p>
              )}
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
      {me.task.text && <Mission task={me.task} openSignal={missionSignal} />}

      {/* Leaderboard */}
      {!revealing && p.board?.some((r) => r.points > 0) && <Standings rows={p.board} me={me.player.name} final={reveal?.stage === 4} paused={p.paused ? p.paused_rounds ?? 2 : 0} />}
      {!revealing && !p.board && p.top5 && (
        <section className="mt-6">
          <h2 className="font-display mb-2 text-[26px] italic">Half-time top five</h2>
          <ol className="rounded-[20px] border border-white/10 bg-white/[.05] px-4 py-2">
            {p.top5.map((n, i) => (
              <motion.li key={n} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }}
                className="flex min-h-[44px] items-center gap-2.5 text-[16.5px]"><span className="text-gold">✦</span>{n}</motion.li>
            ))}
          </ol>
          <p className="mt-1.5 text-[13.5px] text-ice">In no particular order of points.</p>
        </section>
      )}

      {/* Round by round */}
      {!revealing && s?.rounds && <MyRounds rounds={s.rounds} taskPoints={s.task_points ?? 0} total={s.points} sealed={s.paused ? p.paused_rounds ?? 2 : 0} />}

      <p className="mt-10 text-center text-[13.5px] text-ice/80">
        <Link to="/games" className="underline underline-offset-4">See the full leaderboard</Link>
      </p>
      <MissionNudge active={nudge && !cardOpen} name={first} roundKey={p.current?.id ?? null} onOpen={() => setMissionSignal((n) => n + 1)} />
    </main>
  )
}

/** The secret mission arrives sealed, so nobody reads it over your shoulder. Tap to open. */
function Mission({ task, openSignal }: { task: MyState['task']; openSignal: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!openSignal) return
    setOpen(true)
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [openSignal])
  const stamp = task.filmed ? { text: 'Filmed!', color: '#b9851c' } : task.done ? { text: 'Completed', color: '#1f8a5b' } : null
  return (
    <section ref={ref} className="mt-6 scroll-mt-24">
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
