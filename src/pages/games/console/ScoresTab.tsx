import { Link } from 'react-router'
import { Section, Seg, useConsole } from '../Console'
import { roundsLeft, scoresVisible, type Visibility } from '../../../lib/games/logic'

export default function ScoresTab() {
  const { data, api, act, busy, board } = useConsole()
  const s = data.settings
  const visible = scoresVisible(s, data.games)
  const left = roundsLeft(data.games)
  const revealing = !!s.reveal_started_at

  return (
    <>
      <div role="status" className={`mb-4 rounded-[18px] p-4 ${revealing ? 'bg-gold/30' : visible ? 'bg-pine/15' : 'bg-berry/15'}`}>
        <p className="font-medium">
          {revealing ? 'The reveal is running. Everyone sees the final standings at the end.' : visible ? 'Players and the TV can see scores.' : 'Scores are hidden from players and the TV.'}
        </p>
        <p className="text-[14px] text-muted">
          {s.scores_visibility === 'auto'
            ? `Auto: hidden once ${s.hide_when_rounds_left} or fewer scored rounds are left (${left} left now).`
            : s.scores_visibility === 'shown' ? 'Set to always show.' : 'Set to always hide.'}
          {' '}You always see true scores here.
        </p>
      </div>

      <Section title="Players and TV">
        <p className="mb-1.5 text-[14px] text-muted">Scores</p>
        <Seg<Visibility> label="Score visibility" value={s.scores_visibility}
          onChange={(v) => act(() => api.updateSettings({ scores_visibility: v }), v === 'auto' ? 'Scores on auto' : v === 'shown' ? 'Scores shown' : 'Scores hidden')}
          options={[{ v: 'shown', label: 'Show' }, { v: 'hidden', label: 'Hide' }, { v: 'auto', label: 'Auto' }]} />
        <p className="mb-1.5 mt-4 text-[14px] text-muted">TV mode</p>
        <Seg label="TV mode" value={s.display_mode}
          onChange={(v) => act(() => api.updateSettings({ display_mode: v }), v === 'halftime' ? 'Half-time: top five names only' : 'Full leaderboard')}
          options={[{ v: 'leaderboard', label: 'Leaderboard' }, { v: 'halftime', label: 'Half-time top 5' }]} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
            onClick={() => act(() => api.updateSettings({ teams_shown_at: new Date().toISOString() }), 'Teams on the TV for a minute')}>
            Show teams on TV
          </button>
          <Link to="/games" target="_blank" className="btn btn-ghost btn-sm">Open public view ↗</Link>
        </div>
      </Section>

      <Section title="Reveal">
        <p className="text-[14.5px]">
          Runs on the TV and every phone: drumroll, then 3rd, 2nd and 1st (four seconds apart), confetti, then the full final table.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!revealing ? (
            <button type="button" className="btn btn-primary" disabled={busy}
              onClick={() => confirm('Start the reveal on the TV and every phone now?') && act(() => api.updateSettings({ reveal_started_at: new Date().toISOString() }), 'Reveal started')}>
              Start reveal
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" disabled={busy}
              onClick={() => act(() => api.updateSettings({ reveal_started_at: null }), 'Reveal reset')}>
              Reset reveal
            </button>
          )}
        </div>
      </Section>

      <Section title="Leaderboard" aside={<span className="text-[13.5px] text-muted">true scores</span>}>
        {board.length === 0 ? (
          <p className="text-muted">Nobody has scored yet.</p>
        ) : (
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-left text-[12.5px] text-muted">
                <th className="py-1 font-normal">#</th>
                <th className="py-1 font-normal">Name</th>
                <th className="py-1 text-right font-normal">Rounds</th>
                <th className="py-1 text-right font-normal">Task</th>
                <th className="py-1 text-right font-normal">Total</th>
              </tr>
            </thead>
            <tbody>
              {board.map((r) => (
                <tr key={r.player_id} className="border-t border-line">
                  <td className="py-1.5 tabular-nums">{r.rank}</td>
                  <td className="py-1.5">
                    {r.name}
                    {r.left_early && <span className="text-muted"> (left)</span>}
                    {r.tied && <span className="ml-1.5 rounded-full bg-gold px-1.5 text-[11px] font-medium tracking-wide text-[#3a2a00]">TIED</span>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{r.round_points}<span className="text-[12px] text-muted">{r.first_places ? ` · ${r.first_places}×1st` : ''}</span></td>
                  <td className="py-1.5 text-right tabular-nums">{r.task_points}</td>
                  <td className="py-1.5 text-right font-medium tabular-nums">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {board.some((r) => r.tied && r.rank <= 3) && (
          <p className="mt-3 rounded-lg bg-gold/25 px-3 py-2 text-[14px]">A tie in the top three: run a sudden-death round, then adjust with a task tick or an edited placing.</p>
        )}
      </Section>
    </>
  )
}
