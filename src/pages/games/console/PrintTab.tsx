import { Link } from 'react-router'
import { Section, useConsole } from '../Console'

export default function PrintTab() {
  const { data } = useConsole()
  const shared = `${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/me`
  const noTask = data.players.filter((p) => p.task_no == null).length
  return (
    <>
      <Section title="Player link">
        <p className="text-[15px]">Make one QR code for this link and put it on the tables. Each player picks their name once and their phone remembers them.</p>
        <p className="mt-2 break-all rounded-xl bg-bg px-3 py-2 font-medium">{shared}</p>
        <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => navigator.clipboard?.writeText(shared).then(() => alert('Link copied.'), () => prompt('Player link', shared))}>Copy link</button>
      </Section>
      <Section title="Print">
        {noTask > 0 && <p className="mb-2 rounded-lg bg-gold/25 px-3 py-1.5 text-[14px]">{noTask} player{noTask === 1 ? ' has' : 's have'} no hidden task yet. Assign tasks on the Setup tab first.</p>}
        <div className="grid gap-2">
          <Link to="/masu/games/print/cards" target="_blank" className="btn btn-primary">Welcome cards (2 per A4) ↗</Link>
          <Link to="/masu/games/print/sheet" target="_blank" className="btn btn-ghost">Backup scoresheet ↗</Link>
        </div>
        <p className="mt-2 text-[13.5px] text-muted">Opens a print-ready page. Print at 100% scale on A4.</p>
      </Section>
    </>
  )
}
