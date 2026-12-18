import { useCallback, useEffect, useRef, useState } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { loadPublic, watchGames, type BoardEntry, type PublicState } from '../../lib/games/api'
import { Snow } from '../../components/Snow'
import { StringLights } from '../../components/StringLights'
import { Confetti, HIDDEN_MESSAGE, RevealStage, useFreshTeams, useRevealTimer, useServerOffset } from '../../components/games/ui'
import { PausedBanner, useIsPhone } from '../../components/games/decor'
import { Bauble, CountUp, GiftTag, RoundGarland, SealedGift, placeTone, pxUnit, tvUnit, useGains, type Unit } from '../../components/games/decor'
import { useMotionPref } from '../../lib/motionPref'
import { gamesUrlShort } from '../../lib/site'
import { GamesTabBar } from '../../components/games/GamesTabBar'

/** Wide landscape screens get the TV layout; phones and portrait screens get a scrolling one. */
function useWide() {
  const q = '(min-width: 900px) and (orientation: landscape)'
  const [wide, setWide] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/**
 * Public, view-only games board: /games (and /scores for the TV).
 * Built for 1920×1080 at five metres; on phones it becomes a scrolling page.
 */
export default function Scores() {
  const wide = useWide()
  const phone = useIsPhone()
  const [state, setState] = useState<PublicState | null>(null)
  const [live, setLive] = useState(true)
  const [failed, setFailed] = useState(false)
  const version = useRef(-1)

  const refresh = useCallback(async (v?: number) => {
    if (!supabase || (v != null && v <= version.current)) return
    try {
      const s = await loadPublic(supabase)
      version.current = s.version
      setState(s)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    document.title = 'Games · Briz Christmas'
    const preview = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null
    if (import.meta.env.DEV && preview) {
      import('../../lib/games/preview').then((m) => setState(m.previewPublic(preview)))
      return
    }
    if (!supabase) return
    refresh()
    return watchGames(supabase, refresh, setLive)
  }, [refresh])

  const offset = useServerOffset(state)
  const forceRefresh = useCallback(() => refresh(), [refresh])
  useRevealTimer(state, offset, forceRefresh)
  const freshTeams = useFreshTeams(state, offset)
  const gains = useGains(state?.board ?? null)
  const u = wide ? tvUnit : pxUnit

  const body = !supabase ? (
    <Note u={u}>Scores aren’t connected yet.</Note>
  ) : !state ? (
    <Note u={u}>{failed ? 'Can’t reach the scores. Retrying…' : 'Warming up the scoreboard…'}</Note>
  ) : wide ? (
    <TvBody state={state} freshTeams={freshTeams} gains={gains} />
  ) : (
    <PhoneBody state={state} freshTeams={freshTeams} gains={gains} />
  )

  return (
    <div className={`night relative ${wide ? 'h-screen overflow-hidden' : 'min-h-screen overflow-x-hidden'}`}>
      <StringLights />
      {!phone && <Snow />}
      <div className={`relative z-[2] ${wide ? 'flex h-full flex-col px-[3.5vw] pb-[3vh] pt-[11vh]' : 'mx-auto max-w-[560px] px-5 pb-32 pt-[92px]'}`}>
        {!(wide && state?.reveal && state.reveal.stage < 4) && <Masthead state={state} u={u} wide={wide} />}
        <div className={wide ? 'mt-[2.5vh] min-h-0 flex-1' : 'mt-6'}>{body}</div>
      </div>
      {state?.reveal?.stage === 4 && <FinalConfetti />}
      {(!live || failed) && state && (
        <p className={`fixed right-4 z-[3] text-ice/80 ${wide ? 'bottom-3' : 'bottom-[88px]'}`} style={{ fontSize: u(13) }} role="status">Reconnecting…</p>
      )}
      {!wide && <GamesTabBar />}
    </div>
  )
}

/* ── Header ──────────────────────────────────────────────────────────────── */

function Masthead({ state, u, wide }: { state: PublicState | null; u: Unit; wide: boolean }) {
  const c = state?.current
  const done = state ? state.rounds_total - state.rounds_left : 0
  const status = !state ? null : !c ? 'That’s a wrap!' : `${c.status === 'live' ? 'Now playing' : 'Up next'} · ${c.name}`
  return (
    <header className={wide ? 'flex items-end justify-between gap-[3vw]' : ''}>
      <div>
        <p className="eyebrow" style={{ fontSize: u(12) }}>Briz Christmas · Games night</p>
        <h1 className="font-display italic leading-[0.95]" style={{ fontSize: u(wide ? 64 : 46) }}>
          The <span className="foil">Leaderboard</span>
        </h1>
        {status && (
          <p className="inline-flex items-center rounded-full border border-white/20 bg-white/[.06]" style={{ marginTop: u(12), padding: `${u(5)} ${u(14)}`, fontSize: u(14.5), gap: u(8) }}>
            {c?.status === 'live' && <span className="pulse-glow inline-block rounded-full bg-berry" style={{ width: u(8), height: u(8) }} />}
            {status}
          </p>
        )}
      </div>
      {state && state.rounds_total > 0 && (
        <div className={wide ? 'w-[36vw] flex-none' : ''} style={wide ? undefined : { marginTop: u(18) }}>
          <p className="eyebrow text-right" style={{ fontSize: u(11), marginBottom: u(2), textAlign: wide ? 'right' : 'left' }}>
            Round {Math.min(done + (c?.status === 'live' && c.scored ? 1 : 0), state.rounds_total) || '–'} of {state.rounds_total}
          </p>
          <RoundGarland total={state.rounds_total} done={done} live={c?.status === 'live' && !!c.scored} u={u} />
          {wide && <MeTicket u={u} />}
        </div>
      )}
      {wide && !(state && state.rounds_total > 0) && <MeTicket u={u} />}
    </header>
  )
}

/** On big screens: where players find their own score and mission (click on a laptop, type it from the TV). */
function MeTicket({ u }: { u: Unit }) {
  const href = `${import.meta.env.BASE_URL}me`
  const shown = gamesUrlShort()
  return (
    <a href={href} className="paper ml-auto flex items-center justify-between no-underline transition-transform hover:-translate-y-0.5"
      style={{ marginTop: u(12), padding: `${u(8)} ${u(16)}`, borderRadius: u(12), gap: u(16), maxWidth: u(460) }}>
      <span className="min-w-0">
        <span className="block uppercase text-[#8a6a1c]" style={{ fontSize: u(10.5), letterSpacing: '.2em' }}>Playing tonight? Your score &amp; secret mission</span>
        <span className="block truncate font-display italic" style={{ fontSize: u(19) }}>{shown}</span>
      </span>
      <span aria-hidden="true" style={{ fontSize: u(20) }}>→</span>
    </a>
  )
}

/* ── Phone ───────────────────────────────────────────────────────────────── */

function PhoneBody({ state, freshTeams, gains }: { state: PublicState; freshTeams: boolean; gains: Record<string, number> }) {
  const u = pxUnit
  if (state.reveal && state.reveal.stage < 4) {
    return <section className="rounded-[24px] border border-white/10 bg-white/[.05] px-4 py-6"><RevealStage reveal={state.reveal} size="phone" /></section>
  }
  const scored = state.board?.some((r) => r.points > 0)
  return (
    <>
      {freshTeams && state.teams.length > 0 && <Teams state={state} u={u} title="Your new teams" />}
      {state.board ? (
        scored ? (
          <>
            {state.reveal?.stage === 4 && <p className="eyebrow mb-1" style={{ fontSize: 12 }}>Final standings</p>}
            {state.paused && <PausedBanner rounds={state.paused_rounds ?? 2} u={u} />}
            <Podium rows={state.board} u={u} gains={gains} />
            <RankList rows={belowPodium(state.board)} u={u} gains={gains} cols={1} />
          </>
        ) : (
          <NotYet u={u} />
        )
      ) : state.top5 ? (
        <HalfTime names={state.top5} u={u} />
      ) : (
        <Hidden u={u} />
      )}
      {!freshTeams && state.teams.length > 0 && !state.reveal && <Teams state={state} u={u} title={state.current?.status === 'live' ? 'Playing now' : 'Teams for the next round'} />}
      <a href={`${import.meta.env.BASE_URL}me`}
        className="paper mt-8 flex items-center justify-between rounded-[16px] px-5 py-4 no-underline transition-transform active:scale-[.98]">
        <span>
          <span className="block text-[12px] uppercase tracking-[.2em] text-[#8a6a1c]">Playing tonight?</span>
          <span className="font-display text-[22px] italic leading-tight">Your score &amp; secret mission</span>
        </span>
        <span aria-hidden="true" className="text-[22px]">→</span>
      </a>
    </>
  )
}

/* ── TV ──────────────────────────────────────────────────────────────────── */

function TvBody({ state, freshTeams, gains }: { state: PublicState; freshTeams: boolean; gains: Record<string, number> }) {
  const u = tvUnit
  if (state.reveal && state.reveal.stage < 4) return <RevealStage reveal={state.reveal} />
  if (freshTeams && state.teams.length > 0) {
    return (
      <section className="flex h-full flex-col">
        <h2 className="font-display italic" style={{ fontSize: u(40) }}>Your new <span className="foil">teams</span></h2>
        <div className="mt-[2vh] grid gap-[1.6vw]" style={{ gridTemplateColumns: `repeat(${state.teams.length > 4 ? 3 : 2}, minmax(0, 1fr))` }}>
          {state.teams.map((t) => <GiftTag key={t.index} index={t.index} label={t.label} members={t.members} u={(n) => u(n * (state.teams.length > 4 ? 1.12 : 1.45))} />)}
        </div>
      </section>
    )
  }
  const scored = state.board?.some((r) => r.points > 0)
  const side = state.teams.length > 0 && !state.reveal
  return (
    <div className="flex h-full gap-[3vw]">
      <section className="flex min-w-0 flex-[1.15] flex-col">
        {state.board && scored ? (
          <>
            {state.reveal?.stage === 4 && <p className="eyebrow" style={{ fontSize: u(14) }}>Final standings</p>}
            {state.paused && <PausedBanner rounds={state.paused_rounds ?? 2} u={(n) => u(n * 0.85)} />}
            <div className="my-auto"><Podium rows={state.board} u={state.paused ? (n) => u(n * 0.7) : u} gains={gains} /></div>
          </>
        ) : state.board ? (
          <NotYet u={u} />
        ) : state.top5 ? (
          <HalfTime names={state.top5} u={u} />
        ) : (
          <Hidden u={u} />
        )}
      </section>
      <section className="min-w-0 flex-[1.35]">
        {state.board && scored ? (
          <RankList rows={belowPodium(state.board)} u={u} gains={gains} cols={belowPodium(state.board).length > 13 ? 2 : 1} fill />
        ) : side ? (
          <Teams state={state} u={u} cols={state.teams.length > 4 ? 3 : 2} scale={state.teams.length > 4 ? 0.8 : 1} title={state.current?.status === 'live' ? 'Playing now' : 'Teams for the next round'} />
        ) : null}
      </section>
    </div>
  )
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

/** Top three places as hanging baubles: 2nd, 1st (bigger, higher), 3rd. Tied players share a bauble. */
/** The first three distinct ranks (a tie for 2nd makes the next player the third bauble, as in the reveal). */
function podiumGroups(rows: BoardEntry[]) {
  // only people who have scored earn a bauble
  const ranks = [...new Set(rows.filter((r) => r.points > 0).map((r) => r.rank))].sort((a, b) => a - b)
  return [1, 2, 3].map((place) => {
    const rank = ranks[place - 1]
    return rank == null ? null : { place, rank, people: rows.filter((r) => r.rank === rank) }
  })
}
const belowPodium = (rows: BoardEntry[]) => {
  const top = new Set(podiumGroups(rows).flatMap((g) => g?.rank ?? []))
  return rows.filter((r) => !top.has(r.rank))
}

function Podium({ rows, u, gains }: { rows: BoardEntry[]; u: Unit; gains: Record<string, number> }) {
  const groups = podiumGroups(rows)
  return (
    <div className="grid grid-cols-3 items-start" style={{ gap: u(10) }}>
      {[1, 0, 2].map((i) => {
        const g = groups[i]
        if (!g) return <div key={i} />
        const first = g.place === 1
        return (
          <div key={g.place} className="flex flex-col items-center text-center">
            <Bauble tone={placeTone(g.place)} width={u(first ? 104 : 82)} drop={first ? 0.25 : 0.7} delay={g.place * 0.7}
              label={`${g.place === 1 ? 'First' : g.place === 2 ? 'Second' : 'Third'} place`}>
              <span className="font-display" style={{ fontSize: u(first ? 48 : 38), lineHeight: 1, color: g.place === 1 ? '#5a3c00' : g.place === 2 ? '#26324f' : '#4a2208' }}>{g.place}</span>
            </Bauble>
            <div style={{ marginTop: u(8) }}>
              {g.people.slice(0, 3).map((p) => (
                <p key={p.name} className="font-display leading-[1.05]" style={{ fontSize: u(first ? 24 : 20) }}>{p.name}</p>
              ))}
              {g.people.length > 3 && <p className="text-ice" style={{ fontSize: u(13) }}>+{g.people.length - 3} more</p>}
              <p className="tabular-nums text-ice" style={{ fontSize: u(14), marginTop: u(3) }}>
                <CountUp value={g.people[0].points} /> pts{g.people.length > 1 ? ' · tied' : ''}
                {gains[g.people[0].name] && <span className="gain-pop ml-1 inline-block font-medium text-gold">+{gains[g.people[0].name]}</span>}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Everyone from 4th down: serif rank, name, dotted leader, points. Rows glide when ranks change. */
function RankList({ rows, u, gains, cols, fill }: { rows: BoardEntry[]; u: Unit; gains: Record<string, number>; cols: 1 | 2; fill?: boolean }) {
  if (!rows.length) return null
  const perCol = Math.ceil(rows.length / cols)
  // On the TV the list fills the column height; on phones rows are a fixed comfortable height.
  const rowH = fill ? `${Math.min(7.2, 78 / perCol)}vh` : u(46)
  const font = fill ? `${Math.min(3.4, (78 / perCol) * 0.46)}vh` : u(17)
  return (
    <LayoutGroup>
      <ol className="grid" style={{
        marginTop: fill ? 0 : u(22), columnGap: u(36),
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${perCol}, ${rowH})`, gridAutoFlow: 'column',
      }}>
        {rows.map((r) => (
          <motion.li layout="position" key={r.name} transition={{ type: 'spring', stiffness: 110, damping: 19 }}
            className="flex min-w-0 items-baseline self-center" style={{ fontSize: font, gap: '0.55em' }}>
            <span className="font-display w-[1.9em] flex-none text-right tabular-nums text-ice" style={{ fontSize: '1.15em' }}>{fill && r.tied ? '=' : ''}{r.rank}</span>
            <span className={`min-w-0 truncate ${r.left_early ? 'text-ice/70' : ''}`}>{r.name}</span>
            {r.tied && !fill && <span className="flex-none rounded-full border border-gold/60 px-[0.5em] text-[0.55em] tracking-[0.18em] text-gold">TIED</span>}
            <span className="leader" aria-hidden="true" />
            {gains[r.name] && <span className="gain-pop flex-none text-[0.8em] font-medium text-gold">+{gains[r.name]}</span>}
            <span className="flex-none font-medium tabular-nums"><CountUp value={r.points} /></span>
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  )
}

function Teams({ state, u, title, cols = 1, scale = 1 }: { state: PublicState; u: Unit; title?: string; cols?: number; scale?: number }) {
  return (
    <section style={{ marginTop: title ? u(28) : 0 }}>
      {title && <h2 className="font-display italic" style={{ fontSize: u(26), marginBottom: u(10) }}>{title}</h2>}
      <div className="grid" style={{ gap: u(10 * scale), gridTemplateColumns: `repeat(${Math.min(cols, state.teams.length)}, minmax(0, 1fr))` }}>
        {state.teams.map((t) => <GiftTag key={t.index} index={t.index} label={t.label} members={t.members} u={scale === 1 ? u : (n) => u(n * scale)} />)}
      </div>
    </section>
  )
}

function Hidden({ u }: { u: Unit }) {
  return (
    <section className="flex flex-col items-center text-center" style={{ paddingTop: u(10) }}>
      <SealedGift width={u(170)} />
      <p className="eyebrow" style={{ fontSize: u(12), marginTop: u(14) }}>Sealed until the reveal</p>
      <p className="font-display italic leading-tight" style={{ fontSize: u(30), marginTop: u(6), maxWidth: u(520) }}>{HIDDEN_MESSAGE}</p>
    </section>
  )
}

function NotYet({ u }: { u: Unit }) {
  return (
    <section className="flex flex-col items-center text-center" style={{ paddingTop: u(6) }}>
      <div className="flex items-start" style={{ gap: u(14) }}>
        <Bauble tone="silver" width={u(54)} drop={0.9} delay={0.6} />
        <Bauble tone="gold" width={u(70)} drop={0.4} delay={0} />
        <Bauble tone="bronze" width={u(54)} drop={1.1} delay={1.2} />
      </div>
      <p className="font-display italic leading-tight" style={{ fontSize: u(30), marginTop: u(14) }}>Nobody’s on the board yet.</p>
      <p className="text-ice" style={{ fontSize: u(15), marginTop: u(4) }}>Points land here after the first round. Warm up those fanning arms.</p>
    </section>
  )
}

function HalfTime({ names, u }: { names: string[]; u: Unit }) {
  return (
    <section className="text-center">
      <p className="eyebrow" style={{ fontSize: u(12) }}>Half-time</p>
      <h2 className="font-display italic" style={{ fontSize: u(34) }}>The top <span className="foil">five</span>, in no order</h2>
      <ul className="flex flex-col items-center" style={{ marginTop: u(14), gap: u(8) }}>
        {names.map((n, i) => (
          <motion.li key={n} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }}
            className="font-display" style={{ fontSize: u(30) }}>
            <span className="text-gold" style={{ marginRight: u(10), fontSize: u(16) }}>✦</span>{n}
          </motion.li>
        ))}
      </ul>
    </section>
  )
}

function Note({ u, children }: { u: Unit; children: React.ReactNode }) {
  return <p className="text-ice" style={{ fontSize: u(18), marginTop: u(20) }}>{children}</p>
}

/** Confetti once when the final table appears. */
function FinalConfetti() {
  const { motionOn } = useMotionPref()
  const [on, setOn] = useState(true)
  useEffect(() => {
    const t = window.setTimeout(() => setOn(false), 6000)
    return () => window.clearTimeout(t)
  }, [])
  return on && motionOn ? <Confetti /> : null
}
