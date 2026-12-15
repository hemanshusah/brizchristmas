import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { OrganiserGate } from '../../components/OrganiserGate'
import { supabase } from '../../lib/supabase'
import { loadAdmin, type AdminData } from '../../lib/games/api'
import { gamesUrlShort } from '../../lib/site'

/* Print views: /masu/games/print/cards (welcome cards, two per A4) and /masu/games/print/sheet (backup scoresheet). */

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
