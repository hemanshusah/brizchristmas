-- 0004: reset the games (for dry runs). Adds one organiser-only function; no table changes.
--
--   games_reset(false)  clears every round's teams and placings, puts all games back to
--                       upcoming, clears hidden-task ticks and "left early", stops any reveal,
--                       and sets scores back to auto. Players, check-in, tasks and phone links stay.
--   games_reset(true)   the same, and removes every player too (a clean start for the real night).
--
-- A reset can't be undone, and it also empties the undo history (older actions would no longer
-- make sense to undo). It is written to the audit log.

create or replace function public.games_reset(p_remove_players boolean default false)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.games_require_organiser();
  -- not logged row by row: a reset is not undoable
  perform set_config('briz.undoing', 'on', true);

  delete from public.game_teams where true; -- also removes team members and results
  update public.games set status = 'upcoming', started_at = null, finished_at = null
   where status <> 'upcoming' or started_at is not null or finished_at is not null;
  if p_remove_players then
    delete from public.players where true;
  else
    update public.players set task_done = false, task_filmed = false, left_early = false
     where task_done or task_filmed or left_early;
  end if;
  update public.game_settings
     set reveal_started_at = null, teams_shown_at = null, display_mode = 'leaderboard', scores_visibility = 'auto'
   where id = 1;

  update public.audit_log set undone = true where not undone;
  insert into public.audit_log (organiser_email, action, tbl, op, undone)
  values (auth.jwt() ->> 'email',
          case when p_remove_players then 'Reset everything and removed players' else 'Reset scores and rounds' end,
          'games', 'RESET', true);
  perform set_config('briz.undoing', 'off', true);
end $$;

revoke execute on function public.games_reset(boolean) from public, anon;
grant execute on function public.games_reset(boolean) to authenticated;
