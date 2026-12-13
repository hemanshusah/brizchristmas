import { useState } from 'react'
import { Section, Seg, Toggle, useConsole } from '../Console'

export default function TasksTab() {
  const { data, api, act, busy } = useConsole()
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [editingTexts, setEditingTexts] = useState(false)
  const taskText = new Map(data.tasks.map((t) => [t.task_no, t.text]))
  const players = data.players
    .filter((p) => filter === 'all' || !p.task_done)
    .sort((a, b) => Number(b.present) - Number(a.present) || a.name.localeCompare(b.name))
  const done = data.players.filter((p) => p.task_done).length
  const filmed = data.players.filter((p) => p.task_filmed).length

  return (
    <>
      <Section title="Hidden tasks" aside={<span className="text-[14px] text-muted">{done} done · {filmed} filmed</span>}>
        <Seg label="Show" value={filter} onChange={setFilter} options={[{ v: 'open', label: 'Not yet completed' }, { v: 'all', label: 'Everyone' }]} />
        <p className="mt-2 text-[13.5px] text-muted">
          Completed +{data.settings.pts_task_done}, filmed by a teammate +{data.settings.pts_task_filmed} more.
        </p>
        {players.length === 0 && <p className="mt-3 text-muted">{filter === 'open' ? 'Everyone has completed their task!' : 'No players yet.'}</p>}
        <ul className="mt-2 divide-y divide-line">
          {players.map((p) => (
            <li key={p.id} className="py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={p.present ? '' : 'text-muted'}>{p.name}{!p.present && !p.left_early ? ' (not here)' : p.left_early ? ' (left)' : ''}</p>
                  <p className="text-[13.5px] leading-snug text-muted">
                    {p.task_no ? `#${p.task_no} ${taskText.get(p.task_no) ?? ''}` : 'No task yet'}
                  </p>
                </div>
                <label className="flex-none">
                  <span className="sr-only">Task for {p.name}</span>
                  <select className="field !min-h-[44px] !w-[76px] !px-2" value={p.task_no ?? ''} disabled={busy}
                    onChange={(e) => act(() => api.updatePlayer(p.id, { task_no: e.target.value ? Number(e.target.value) : null }), `Task changed for ${p.name}`)}>
                    <option value="">—</option>
                    {data.tasks.map((t) => <option key={t.task_no} value={t.task_no}>#{t.task_no}</option>)}
                  </select>
                </label>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-2">
                  <Toggle label={`${p.name} completed`} on={p.task_done} disabled={busy || !p.task_no}
                    onChange={(v) => act(() => api.updatePlayer(p.id, v ? { task_done: true } : { task_done: false, task_filmed: false }))} />
                  Completed
                </span>
                <span className="inline-flex items-center gap-2">
                  <Toggle label={`${p.name} filmed`} on={p.task_filmed} disabled={busy || !p.task_done}
                    onChange={(v) => act(() => api.updatePlayer(p.id, { task_filmed: v }))} />
                  Filmed
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Task texts" aside={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingTexts(!editingTexts)}>{editingTexts ? 'Close' : 'Edit'}</button>}>
        {editingTexts ? (
          <ol className="grid gap-3">
            {data.tasks.map((t) => <TaskText key={t.task_no} no={t.task_no} text={t.text} />)}
          </ol>
        ) : (
          <p className="text-[14px] text-muted">{data.tasks.length} tasks. Edit the wording here; players see the new text straight away.</p>
        )}
      </Section>
    </>
  )
}

function TaskText({ no, text }: { no: number; text: string }) {
  const { api, act, busy } = useConsole()
  const [v, setV] = useState(text)
  return (
    <li>
      <label htmlFor={`task-${no}`} className="text-[14px] text-muted">Task #{no}</label>
      <textarea id={`task-${no}`} className="field mt-1" rows={2} maxLength={300} value={v} onChange={(e) => setV(e.target.value)} />
      {v.trim() !== text && (
        <button type="button" className="btn btn-primary btn-sm mt-1" disabled={busy || !v.trim()} onClick={() => act(() => api.updateTask(no, v.trim()), `Task #${no} saved`)}>Save</button>
      )}
    </li>
  )
}
