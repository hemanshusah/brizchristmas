import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { OrganiserGate } from '../../components/OrganiserGate'
import { supabase } from '../../lib/supabase'
import { loadAdmin, type AdminData } from '../../lib/games/api'
import { gamesUrlShort } from '../../lib/site'
import { loadCards, type CardPerson } from '../../lib/games/api'
import { ChristmasCard } from '../../components/games/ChristmasCard'

/* Print views: /masu/games/print/cards (welcome cards, two per A4), /masu/games/print/xmas (personal Christmas cards)
   and /masu/games/print/sheet (backup scoresheet). */

const PRINT_CSS = `
@page { size: A4 portrait; margin: 0; }
@page sheet { size: A4 landscape; margin: 10mm; }
@media print {
  html, body { background: #fff !important; }
  .no-print, header.hero-sky { display: none !important; }
  .print-root { padding: 0 !important; margin: 0 !important; max-width: none !important; }
}
.a4 { width: 210mm; height: 297mm; overflow: hidden; break-after: page; background: #fff; color: #0f1a33; }
.a4:last-child { break-after: auto; }
.card-slot { height: 148.5mm; display: grid; grid-template-columns: 1fr 1fr; position: relative; }
.card-slot + .card-slot { border-top: 0.3mm dashed #9aa6bf; }
.panel { padding: 14mm 12mm; display: flex; flex-direction: column; }
.panel + .panel { border-left: 0.3mm dashed #c4cde0; }
.sheet { page: sheet; color: #0f1a33; background: #fff; }
.sheet table { border-collapse: collapse; width: 100%; font-size: 10.5pt; }
.sheet th, .sheet td { border: 0.3mm solid #8d99b3; padding: 1.6mm 2mm; }
.sheet th { font-weight: 500; text-align: left; background: #eef3fc; }
.sheet tr { break-inside: avoid; }
@media screen {
  .a4 { margin: 0 auto 8mm; box-shadow: 0 2px 16px rgba(0,0,0,.15); }
  .sheet { padding: 10mm; margin: 0 auto; max-width: 297mm; box-shadow: 0 2px 16px rgba(0,0,0,.15); }
}
`

export default function Print() {
  const { what } = useParams()
  if (what === 'xmas') {
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('preview')) return <XmasCards sample />
    return (
      <OrganiserGate title="Christmas cards" docTitle="Christmas cards · Briz Christmas">
        {() => <XmasCards />}
      </OrganiserGate>
    )
  }
  return (
    <OrganiserGate title={what === 'sheet' ? 'Backup scoresheet' : 'Welcome cards'} docTitle="Print · Briz Christmas Games">
      {() => <PrintBody what={what === 'sheet' ? 'sheet' : 'cards'} />}
    </OrganiserGate>
  )
}

function PrintBody({ what }: { what: 'cards' | 'sheet' }) {
  const [data, setData] = useState<AdminData | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (supabase) loadAdmin(supabase).then(setData, (e) => setError((e as Error).message))
  }, [])

  if (error) return <p role="alert" className="p-6 text-berry">{error}</p>
  if (!data) return <p className="p-6 text-muted">Loading…</p>

  const players = data.players.filter((p) => !p.left_early).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <main className="print-root mx-auto px-4 py-6">
      <style>{PRINT_CSS}</style>
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] text-muted">
          {what === 'cards' ? `${players.length} cards on ${Math.ceil(players.length / 2)} A4 pages. Cut on the long dashed line, fold on the short one.` : `${players.length} players. Prints on A4 landscape.`}
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Print</button>
      </div>
      {what === 'cards' ? <Cards data={data} players={players} /> : <Sheet data={data} players={players} />}
    </main>
  )
}

function Cards({ data, players }: { data: AdminData; players: AdminData['players'] }) {
  const text = new Map(data.tasks.map((t) => [t.task_no, t.text]))
  const link = gamesUrlShort()
  const pages: AdminData['players'][] = []
  for (let i = 0; i < players.length; i += 2) pages.push(players.slice(i, i + 2))
  const s = data.settings
  return (
    <>
      {pages.map((pair, i) => (
        <section key={i} className="a4">
          {pair.map((p) => (
            <div key={p.id} className="card-slot">
              <div className="panel" style={{ background: 'linear-gradient(180deg, #1747b8 0%, #0b2466 100%)', color: '#fff' }}>
                <p style={{ fontSize: '10.5pt', color: '#cfe0ff', letterSpacing: '0.04em' }}>BRIZ CHRISTMAS GET-TOGETHER</p>
                <h2 style={{ fontSize: p.name.length > 16 ? '28pt' : '36pt', lineHeight: 1.05, marginTop: '10mm' }}>Welcome,<br />{p.name}!</h2>
                <div style={{ marginTop: 'auto' }}>
                  <p style={{ fontSize: '13pt' }}>Scan the QR code, tap your name and type the code inside this card.</p>
                  <p style={{ fontSize: '10pt', color: '#cfe0ff', marginTop: '2mm' }}>{link}</p>
                </div>
              </div>
              <div className="panel">
                <p style={{ fontSize: '10.5pt', color: '#53607a', letterSpacing: '0.04em' }}>FOR YOUR EYES ONLY</p>
                <h3 style={{ fontSize: '26pt', marginTop: '6mm', color: '#1747b8' }}>Secret mission</h3>
                <p style={{ fontSize: '14pt', lineHeight: 1.4, marginTop: '5mm' }}>{p.task_no ? text.get(p.task_no) : '(No task assigned yet)'}</p>
                <p style={{ marginTop: 'auto', fontSize: '11.5pt', color: '#53607a' }}>
                  {s.pts_task_done} points, +{s.pts_task_filmed} if a teammate films it. Tell an organiser when it’s done.
                </p>
                <p style={{ marginTop: '4mm', display: 'flex', alignItems: 'center', gap: '4mm', fontSize: '11pt', color: '#53607a' }}>
                  Your code for {link.replace(/^https?:\/\//, '')}
                  <span style={{ border: '0.5mm solid #1747b8', borderRadius: '2mm', padding: '1mm 3mm', fontSize: '20pt', letterSpacing: '0.25em', color: '#1747b8', fontWeight: 600 }}>{p.code}</span>
                </p>
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

function Sheet({ data, players }: { data: AdminData; players: AdminData['players'] }) {
  const rounds = data.games.filter((g) => g.scored && g.status !== 'skipped')
  return (
    <section className="sheet">
      <h2 style={{ fontSize: '20pt' }}>Briz Christmas Games: backup scoresheet</h2>
      <p style={{ fontSize: '10pt', color: '#53607a', margin: '1mm 0 4mm' }}>
        Points per round: 1st {data.settings.pts_first}, 2nd {data.settings.pts_second}, 3rd {data.settings.pts_third}. Task {data.settings.pts_task_done}, filmed +{data.settings.pts_task_filmed}.
      </p>
      <table>
        <thead>
          <tr>
            <th style={{ width: '22%' }}>Player</th>
            {rounds.map((g) => <th key={g.id} style={{ fontSize: '9pt' }}>{g.name}</th>)}
            <th>Task</th>
            <th>Filmed</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              {rounds.map((g) => <td key={g.id} />)}
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/* ── Personal Christmas cards: four A6 cards per A4, or one per A6 sheet ─────────────── */

const XMAS_CSS = `
@page xa4 { size: A4 portrait; margin: 0; }
@page xa6 { size: A6 portrait; margin: 0; }
@media print {
  html, body { background: #fff !important; }
  .no-print, header.hero-sky { display: none !important; }
  .print-root { padding: 0 !important; margin: 0 !important; max-width: none !important; }
}
.xa4 { page: xa4; width: 210mm; height: 297mm; display: grid; grid-template-columns: 105mm 105mm; grid-template-rows: 148.5mm 148.5mm;
  overflow: hidden; break-after: page; background: #fff; position: relative; }
.xa4 .slot { display: flex; align-items: center; justify-content: center; position: relative; }
.xa4 .slot .xcard { width: 95mm; }
.xa4::before, .xa4::after { content: ''; position: absolute; background: #c4cde0; }
.xa4::before { left: 105mm; top: 0; bottom: 0; width: 0.2mm; }
.xa4::after { top: 148.5mm; left: 0; right: 0; height: 0.2mm; }
.xa6 { page: xa6; width: 105mm; height: 148mm; break-after: page; overflow: hidden; background: #fff; }
.xa6 .xcard { width: 105mm; }
.xa6 .xcard-in { border-radius: 0; }
.xa4:last-child, .xa6:last-child { break-after: auto; }
@media screen {
  .xa4, .xa6 { margin: 0 auto 8mm; box-shadow: 0 2px 16px rgba(0,0,0,.15); }
}
`

function XmasCards({ sample = false }: { sample?: boolean }) {
  const [people, setPeople] = useState<CardPerson[] | null>(null)
  const [error, setError] = useState('')
  const [size, setSize] = useState<'a4' | 'a6'>('a4')
  const [all, setAll] = useState(false)
  useEffect(() => {
    if (import.meta.env.DEV && sample) {
      import('../../lib/games/preview').then(async (m) => setPeople(new URLSearchParams(location.search).get('preview') === 'pack' ? await m.previewPackCards() : m.previewCards()))
      return
    }
    if (supabase) loadCards(supabase).then(setPeople, (e) => setError((e as Error).message))
  }, [sample])
  if (error) return <p role="alert" className="p-6 text-berry">{error}</p>
  if (!people) return <p className="p-6 text-muted">Loading…</p>

  const list = people.filter((p) => all ? p.card : p.card?.photo && p.card?.message)
  const missing = people.length - people.filter((p) => p.card?.photo && p.card?.message).length
  const pages: CardPerson[][] = []
  const per = size === 'a4' ? 4 : 1
  for (let i = 0; i < list.length; i += per) pages.push(list.slice(i, i + per))
  return (
    <main className="print-root mx-auto px-4 py-6">
      <style>{XMAS_CSS}</style>
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
        <div className="text-[15px] text-muted">
          <p>{list.length} cards on {pages.length} {size === 'a4' ? 'A4' : 'A6'} page{pages.length === 1 ? '' : 's'}.{size === 'a4' ? ' Cut on the grey lines.' : ''}</p>
          {missing > 0 && (
            <label className="mt-1 flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
              Include unfinished cards ({missing} missing a photo or message)
            </label>
          )}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="xsize" className="sr-only">Paper</label>
          <select id="xsize" className="field !min-h-[40px] !w-auto !py-1" value={size} onChange={(e) => setSize(e.target.value as 'a4' | 'a6')}>
            <option value="a4">4 per A4</option>
            <option value="a6">1 per A6 card</option>
          </select>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      <p className="no-print mx-auto mb-4 max-w-[210mm] text-[13.5px] text-muted">Print at 100% scale with “Background graphics” turned on, on matte or silk card (250–300 gsm) for the best blue.</p>
      {pages.map((page, i) => (
        <section key={i} className={size === 'a4' ? 'xa4' : 'xa6'}>
          {page.map((p) => (
            <div key={p.user_id} className="slot">
              <ChristmasCard name={p.name} message={p.card?.message ?? null} photo={p.card?.photo ?? null} />
            </div>
          ))}
        </section>
      ))}
    </main>
  )
}
