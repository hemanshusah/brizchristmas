-- Games night checks (after 0001 + 0002 + 0003): a simulated evening plus access rules.
--
-- Run on a THROWAWAY copy of the database with psql, never on the live project:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/games_checks.sql
-- It runs statement by statement (autocommit), because undo works per saved action
-- (per transaction). It leaves its test data behind.
--
-- Each check prints "PASS …" or stops with "FAIL …".
-- Callers are impersonated the way PostgREST does it: role + request.jwt.claims.

\set QUIET on
\o /dev/null
set client_min_messages = notice;

insert into public.organisers (email) values ('games-organiser@example.com') on conflict do nothing;

create function pg_temp.as_org() returns void language sql as $$
  select set_config('role', 'authenticated', false),
         set_config('request.jwt.claims', '{"role":"authenticated","email":"games-organiser@example.com"}', false);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', false), set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;
create function pg_temp.as_stranger() returns void language sql as $$
  select set_config('role', 'authenticated', false),
         set_config('request.jwt.claims', '{"role":"authenticated","email":"stranger@example.com"}', false);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', false), set_config('request.jwt.claims', '', false);
$$;
create function pg_temp.ok(p boolean, msg text) returns void language plpgsql as $$
begin
  if p is distinct from true then raise exception 'FAIL %', msg; end if;
  raise notice 'PASS %', msg;
end $$;
-- total points for a player by name (as the database computes them)
create function pg_temp.pts(p_name text) returns int language sql as $$
  select total from public.leaderboard where name = p_name;
$$;
create function pg_temp.pid(p_name text) returns uuid language sql security definer as $$
  select id from public.players where name = p_name;
$$;
create function pg_temp.gid(p_order int) returns bigint language sql as $$
  select id from public.games where sort_order = p_order;
$$;
-- teams as a json array of arrays of player ids: players by name, comma-separated per team
create function pg_temp.teams(variadic p text[]) returns jsonb language sql as $$
  select jsonb_agg((select jsonb_agg(pg_temp.pid(btrim(n))) from unnest(string_to_array(t, ',')) n) order by o)
  from unnest(p) with ordinality as x(t, o);
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ── 1. Players: import from RSVPs, add by hand, tasks ───────────────────────────────────
select pg_temp.as_admin();
insert into public.rsvps (user_id, name, status, food, plus_one, plus_name, plus_food) values
  ('00000000-0000-4000-b000-000000000001', 'Asha',  'yes',   'veg', true,  null,  'veg'),
  ('00000000-0000-4000-b000-000000000002', 'Bikash', 'maybe', 'veg', true,  'Bina', 'veg'),
  ('00000000-0000-4000-b000-000000000003', 'Chandra', 'no',  null,  false, null,  null);

select pg_temp.as_org();
select pg_temp.ok(public.games_import_rsvps() = 4, 'import adds yes/maybe guests and plus-ones (4)');
select pg_temp.ok(public.games_import_rsvps() = 0, 'importing again adds nobody');
select pg_temp.ok((select name from public.players where is_plus_one and rsvp_user_id = '00000000-0000-4000-b000-000000000001') = 'Asha''s guest',
                  'blank plus-one name becomes "<name>''s guest"');
insert into public.players (name) select 'P' || lpad(i::text, 2, '0') from generate_series(5, 22) i;
select pg_temp.ok(public.games_assign_tasks() = 22, 'tasks assigned to 22 players');
select pg_temp.ok((select count(distinct task_no) from public.players) = 22, 'every task is different');
select pg_temp.ok((select length(min(access_token)) >= 16 and count(distinct access_token) = 22 from public.players), 'unique tokens of 16+ characters');
update public.players set present = true;
select pg_temp.ok((select count(*) from public.players where present) = 22, 'check-in: 22 present');

-- ── 2. Team pick (manual), round 1 ──────────────────────────────────────────────────────
select public.games_set_teams(pg_temp.gid(0), pg_temp.teams(
  'Asha,Asha''s guest,Bikash,Bina,P05', 'P06,P07,P08,P09', 'P10,P11,P12,P13,P14', 'P15,P16,P17,P18', 'P19,P20,P21,P22'), true);
select pg_temp.ok((select string_agg(label, ',' order by team_index) from public.game_teams where game_id = pg_temp.gid(0)) = 'Cow,Duck,Cat,Goat,Dog',
                  'team pick uses animal names');
select pg_temp.ok((select string_agg(label, ',' order by team_index) from public.game_teams where game_id = pg_temp.gid(1)) = 'Blue,Green,White,Silver,Gold',
                  'the same teams carry into round 1 with colours');
select public.games_save_results(pg_temp.gid(0), '[]');
update public.games set status = 'live', started_at = now() where id = pg_temp.gid(1);
select pg_temp.ok((public.games_public() -> 'current' ->> 'name') = 'Plate Fan', 'TV shows the live round');
select public.games_save_results(pg_temp.gid(1), '[1, 2, 3, null, null]');
select pg_temp.ok(pg_temp.pts('Asha') = 3 and pg_temp.pts('P06') = 2 and pg_temp.pts('P10') = 1 and pg_temp.pts('P15') = 0,
                  'round 1: 3/2/1/0 per team member');
select pg_temp.ok(pg_temp.pts('Asha') = 3, 'team pick scores nothing');

-- ── 3. Late arrival, round 2 with a tie for 1st ─────────────────────────────────────────
insert into public.players (name, present) values ('Late Lata', true);
select public.games_assign_tasks();
select public.games_set_teams(pg_temp.gid(2), pg_temp.teams(
  'Asha,P06,P10,P15,P19', 'Asha''s guest,P07,P11,P16,P20', 'Bikash,P08,P12,P17,P21', 'Bina,P09,P13,P18,P22', 'P05,P14,Late Lata'));
select public.games_save_results(pg_temp.gid(2), '[1, 1, 3, null, null]');
select pg_temp.ok(pg_temp.pts('Asha') = 6 and pg_temp.pts('P07') = 5 and pg_temp.pts('Bikash') = 4 and pg_temp.pts('Late Lata') = 0,
                  'round 2: tie for 1st → both 3, next team 1');

-- ── 4. Early leaver, round 3; skip round 5 → scores hide with two rounds left ───────────
update public.players set left_early = true, present = false where name = 'P05';
select public.games_set_teams(pg_temp.gid(3), pg_temp.teams(
  'Asha,P07,P12,P18,Late Lata', 'Asha''s guest,P08,P13,P19', 'Bikash,P09,P14,P20', 'Bina,P10,P15,P21', 'P06,P11,P16,P17,P22'));
select public.games_save_results(pg_temp.gid(3), '[null, null, 2, 1, 3]');
select pg_temp.ok(pg_temp.pts('P05') = 3, 'early leaver keeps their points');
select pg_temp.ok(pg_temp.pts('Bina') = 3 + 0 + 3, 'Bina: round 1 3, round 2 0, round 3 1st 3 = 6');
select pg_temp.ok(public.games_scores_visible(), 'three scored rounds left: scores visible');
update public.games set status = 'skipped' where sort_order = 5;
select pg_temp.ok(not public.games_scores_visible(), 'skipping a round leaves two: scores hide (auto)');
update public.games set status = 'upcoming' where sort_order = 5;
select pg_temp.ok(public.games_scores_visible(), 'un-skipping shows them again');
update public.games set status = 'skipped' where sort_order = 5;

-- ── 5. Final rounds: the board pauses (auto), or hides completely (set by an organiser) ─────
select pg_temp.as_anon();
select pg_temp.ok((public.games_public() ->> 'visible')::boolean = false and (public.games_public() ->> 'paused')::boolean
                  and (public.games_public() ->> 'paused_rounds')::int = 2
                  and jsonb_array_length(public.games_public() -> 'board') = 23, 'two rounds left (auto): board paused, still shown');
select pg_temp.as_org();
update public.game_settings set scores_visibility = 'hidden';
select pg_temp.as_anon();
select pg_temp.ok((public.games_public() ->> 'visible')::boolean = false
                  and not (public.games_public() ->> 'paused')::boolean
                  and public.games_public() -> 'board' = 'null'::jsonb
                  and public.games_public() -> 'top5' = 'null'::jsonb
                  and public.games_public()::text !~ '"(points|rank)"', 'hidden by an organiser: TV data has no points or ranks');
select pg_temp.as_admin();
create temp table t_tok as select access_token from public.players where name = 'Asha';
grant select on t_tok to anon, authenticated;
select pg_temp.as_anon();
select pg_temp.ok(public.games_me((select access_token from t_tok)) -> 'score' = 'null'::jsonb
                  and public.games_me((select access_token from t_tok))::text !~ '"(points|rank|above_points|rounds)"',
                  'hidden: player page has no points or ranks');
select pg_temp.ok(public.games_me((select access_token from t_tok)) -> 'task' ->> 'text' is not null, 'player sees their own task text');
select pg_temp.as_org();
update public.game_settings set scores_visibility = 'auto';
select pg_temp.as_anon();
select pg_temp.ok((public.games_me((select access_token from t_tok)) -> 'score' ->> 'paused')::boolean
                  and (public.games_me((select access_token from t_tok)) -> 'score' ->> 'points') is not null, 'paused: player sees their paused score');
select pg_temp.ok(public.games_me('not-a-real-token-123456') is null and public.games_me(null) is null and public.games_me('short') is null,
                  'wrong or missing token → null');

-- ── 6. Rounds 4 and 6, hidden tasks ─────────────────────────────────────────────────────
select pg_temp.as_org();
select public.games_set_teams(pg_temp.gid(4), pg_temp.teams(
  'Asha,P08,P14,P21', 'Asha''s guest,P09,P15,P22,Late Lata', 'Bikash,P10,P16,P06', 'Bina,P11,P17,P07', 'P12,P13,P18,P19,P20'));
select public.games_save_results(pg_temp.gid(4), '[3, null, 1, 2, null]');
select public.games_set_teams(pg_temp.gid(6), pg_temp.teams(
  'Asha,P09,P16,P22', 'Asha''s guest,P10,P17,P06', 'Bikash,P11,P18,P07,Late Lata', 'Bina,P12,P19,P08', 'P13,P14,P15,P20,P21'));
select public.games_save_results(pg_temp.gid(6), '[null, null, null, 1, 2]');
update public.players set task_done = true where name in ('P20', 'P21');
update public.players set task_filmed = true where name = 'P21';
select pg_temp.ok(pg_temp.pts('P21') = 0 + 1 + 3 + 1 + 2 + 2 + 4, 'P21: rounds 0+1+3+1+2, task 2 + filmed 4 = 13');
select pg_temp.as_anon();
select pg_temp.ok((select (b ->> 'points')::int from jsonb_array_elements(public.games_public() -> 'board') b where b ->> 'name' = 'P21') = 0 + 1 + 3 + 2 + 4,
                  'paused board leaves out the final two rounds (P21 = rounds 0+1+3, tasks 6 = 10)');
select pg_temp.as_org();
do $$ begin
  update public.players set task_filmed = true, task_done = false where name = 'P22';
  raise exception 'FAIL filmed without completed was allowed';
exception when check_violation then raise notice 'PASS filmed needs completed';
end $$;

-- ── 7. Undo and reopening a round ───────────────────────────────────────────────────────
create temp table t_before as select player_id, total from public.leaderboard;
grant select on t_before to authenticated;
select public.games_save_results(pg_temp.gid(6), '[1, 2, 3, null, null]'); -- a wrong save
select pg_temp.ok(pg_temp.pts('Asha') <> (select total from t_before where player_id = pg_temp.pid('Asha')), 'the wrong save changed totals');
select pg_temp.ok(public.games_undo() = 'Saved results for Cone Vision', 'undo names the action it reverted');
select pg_temp.ok(not exists (select 1 from public.leaderboard b join t_before t using (player_id) where b.total <> t.total),
                  'undo restores every total');
select pg_temp.ok(not exists (select 1 from public.leaderboard b left join t_before t using (player_id) where t.player_id is null), 'nobody added or lost');
-- reopen round 3 and change placings
select public.games_save_results(pg_temp.gid(3), '[1, null, 2, null, 3]');
select pg_temp.ok(pg_temp.pts('Asha') = (select total from t_before where player_id = pg_temp.pid('Asha')) + 3
                  and pg_temp.pts('Bina') = (select total from t_before where player_id = pg_temp.pid('Bina')) - 3,
                  'reopened round 3: totals recalculated');
select public.games_undo();
select pg_temp.ok(not exists (select 1 from public.leaderboard b join t_before t using (player_id) where b.total <> t.total), 'undo the reopen too');
-- undo of a deleted player brings back their rounds
delete from public.players where name = 'P13';
select pg_temp.ok(pg_temp.pts('P13') is null, 'deleted player gone');
select public.games_undo();
select pg_temp.ok(pg_temp.pts('P13') = (select total from t_before where player_id = pg_temp.pid('P13')), 'undo restores a deleted player with their rounds');
-- undo of a toggle only puts back what that change touched
update public.players set task_done = true where name = 'P11';
select public.games_undo();
select pg_temp.ok(not (select task_done from public.players where name = 'P11'), 'undo a task tick');

-- ── 8. Leaderboard order, view for organisers ───────────────────────────────────────────
select pg_temp.ok((select count(*) from public.leaderboard) = 23, 'leaderboard lists everyone present, left early or played (23)');
select pg_temp.ok(not exists (
  select 1 from public.leaderboard a join public.leaderboard b on a.rank < b.rank
  where a.total < b.total or (a.total = b.total and a.first_places < b.first_places)
     or (a.total = b.total and a.first_places = b.first_places and a.task_level < b.task_level)), 'ranks follow total, 1st places, task');
select pg_temp.ok(not exists (select 1 from public.leaderboard where tied <> (select count(*) > 1 from public.leaderboard l2 where l2.rank = leaderboard.rank)),
                  'tied flag marks shared ranks');

-- ── 9. Reveal ───────────────────────────────────────────────────────────────────────────
update public.game_settings set reveal_started_at = now() - interval '2 seconds';
select pg_temp.as_anon();
select pg_temp.ok((public.games_public() -> 'reveal' ->> 'stage')::int = 0 and jsonb_array_length(public.games_public() -> 'reveal' -> 'podium') = 0
                  and public.games_public() -> 'board' = 'null'::jsonb, 'reveal stage 0: nothing shown');
select pg_temp.as_org();
update public.game_settings set reveal_started_at = now() - interval '5 seconds';
select pg_temp.as_anon();
select pg_temp.ok(jsonb_array_length(public.games_public() -> 'reveal' -> 'podium') = 1
                  and (public.games_public() -> 'reveal' -> 'podium' -> 0 ->> 'place')::int = 3, 'reveal stage 1: 3rd place only');
select pg_temp.as_org();
update public.game_settings set reveal_started_at = now() - interval '13 seconds';
select pg_temp.as_anon();
select pg_temp.ok(jsonb_array_length(public.games_public() -> 'reveal' -> 'podium') = 3, 'reveal stage 3: 3rd, 2nd and 1st');
select pg_temp.ok(public.games_public() -> 'board' = 'null'::jsonb, 'full table still hidden before the end of the reveal');
select pg_temp.as_org();
update public.game_settings set reveal_started_at = now() - interval '25 seconds';
select pg_temp.as_anon();
select pg_temp.ok(jsonb_array_length(public.games_public() -> 'board') = 23, 'reveal done: full table for everyone');
select pg_temp.ok((public.games_me((select access_token from t_tok)) -> 'score' ->> 'rank') is not null, 'reveal done: player sees their final rank');
reset role;
select pg_temp.ok((select (m -> 'score' ->> 'points')::int
                          = (m -> 'score' ->> 'task_points')::int + (select sum((r ->> 'points')::int) from jsonb_array_elements(m -> 'score' -> 'rounds') r)
                     and jsonb_array_length(m -> 'score' -> 'rounds') = (select count(*) from public.games where scored and status = 'done')
                   from (select public.games_me((select access_token from t_tok)) as m) x),
                  'round-by-round points add up to the total, one entry per finished round');
select pg_temp.as_anon();

-- ── 10. Half-time mode ──────────────────────────────────────────────────────────────────
select pg_temp.as_org();
update public.game_settings set reveal_started_at = null, scores_visibility = 'shown', display_mode = 'halftime';
select pg_temp.as_anon();
select pg_temp.ok(jsonb_array_length(public.games_public() -> 'top5') = 5 and public.games_public() -> 'board' = 'null'::jsonb
                  and public.games_public()::text !~ '"points"', 'half-time: top five names, no points');
select pg_temp.as_org();
update public.game_settings set display_mode = 'leaderboard', scores_visibility = 'auto';

-- ── 11. Shared /me link: pick your name, then type your code ───────────────────────────
reset role; -- helpers below must run as the database owner
create function pg_temp.pcode(p_name text) returns text language sql security definer as $$
  select code from public.players where name = p_name $$;
create function pg_temp.wrong(p_name text) returns text language sql security definer as $$
  select lpad(((code::int + 1) % 10000)::text, 4, '0') from public.players where name = p_name $$;
select pg_temp.ok((select bool_and(code ~ '^[0-9]{4}$') from public.players), 'every player has a 4-digit code');
select pg_temp.as_org();
select pg_temp.ok((select api_code ~ '^[0-9]{4}$' from (select code as api_code from public.players order by created_at desc limit 1) x),
                  'organisers can read codes');
select pg_temp.as_anon();
select pg_temp.ok(jsonb_array_length(public.games_roster()) = 22, 'roster lists everyone except early leavers');
select pg_temp.ok(public.games_roster()::text !~ '(access_token|task|code)', 'roster has no tokens, tasks or codes');
select pg_temp.ok(public.games_claim(pg_temp.pid('P12'), pg_temp.wrong('P12')) ->> 'error' = 'wrong_code', 'wrong code is refused');
select pg_temp.ok((public.games_claim(pg_temp.pid('P12'), '') ->> 'tries_left')::int = 3, 'wrong tries are counted');
select pg_temp.ok(public.games_claim(pg_temp.pid('P12'), pg_temp.pcode('P12')) ? 'token', 'right code gets the token');
select pg_temp.ok(public.games_claim(pg_temp.pid('P12'), pg_temp.pcode('P12')) ->> 'error' = 'taken', 'second pick of the same name is refused, even with the code');
select pg_temp.as_org();
select public.games_reset_claim(pg_temp.pid('P12'));
select pg_temp.as_anon();
select pg_temp.ok(public.games_claim(pg_temp.pid('P12'), pg_temp.pcode('P12')) ? 'token', 'after an organiser reset the name can be picked again');
do $$ begin for i in 1..5 loop perform public.games_claim(pg_temp.pid('P13'), pg_temp.wrong('P13')); end loop; end $$;
select pg_temp.ok(public.games_claim(pg_temp.pid('P13'), pg_temp.pcode('P13')) ->> 'error' = 'locked', 'five wrong codes lock the name, even for the right code');
select pg_temp.ok(public.games_roster() @> '[{"locked": true}]', 'the name picker shows the lock');
select pg_temp.as_org();
select public.games_reset_claim(pg_temp.pid('P13'));
select pg_temp.as_anon();
select pg_temp.ok(public.games_claim(pg_temp.pid('P13'), pg_temp.pcode('P13')) ? 'token', 'an organiser reset unlocks it');
select pg_temp.as_org();
insert into public.players (name) values ('Walk-in code check');
select pg_temp.ok((select code ~ '^[0-9]{4}$' from public.players where name = 'Walk-in code check'), 'walk-ins get a code automatically');
delete from public.players where name = 'Walk-in code check';

-- ── 12. Nobody but organisers can read private data or write anything ───────────────────
select pg_temp.as_anon();
do $$
declare t text;
begin
  foreach t in array array['players', 'hidden_tasks', 'games', 'game_teams', 'team_members', 'game_results', 'audit_log', 'games_board', 'leaderboard'] loop
    begin
      execute format('select 1 from public.%I limit 1', t);
      raise exception 'FAIL anon can read %', t;
    exception when insufficient_privilege then null;
    end;
  end loop;
  raise notice 'PASS anon cannot read players, tasks, rounds, results, audit log or standings';
end $$;
do $$
begin
  begin update public.game_settings set scores_visibility = 'shown'; raise exception 'FAIL anon updated settings';
  exception when insufficient_privilege then null; end;
  begin perform public.games_undo(); raise exception 'FAIL anon called undo';
  exception when insufficient_privilege then null; end;
  begin perform public.games_save_results(1, '[1]'); raise exception 'FAIL anon saved results';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS anon cannot change settings or call organiser functions';
end $$;

select pg_temp.as_stranger();
do $$
declare n int;
begin
  update public.game_settings set scores_visibility = 'shown';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL stranger updated settings'; end if;
  update public.players set task_done = true;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL stranger updated players'; end if;
  if exists (select 1 from public.players) or exists (select 1 from public.leaderboard) or exists (select 1 from public.audit_log) then
    raise exception 'FAIL stranger can read players, standings or audit log';
  end if;
  begin insert into public.games (sort_order, name) values (99, 'x'); raise exception 'FAIL stranger inserted a game';
  exception when insufficient_privilege then null; end;
  begin perform public.games_set_teams(1, '[[],[]]'); raise exception 'FAIL stranger set teams';
  exception when insufficient_privilege then null; end;
  begin perform public.games_undo(); raise exception 'FAIL stranger undid';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS signed-in non-organisers can read nothing private and write nothing';
end $$;

-- ── 12. Welcome cards: only the RSVP'd person, only by their own token ─────────────────
reset role;
select pg_temp.as_org();
insert into public.games_welcome (rsvp_user_id, message, photo)
  values ('00000000-0000-4000-b000-000000000001', 'Welcome Asha!', 'data:image/png;base64,AAAA');
select pg_temp.as_anon();
do $$ begin
  begin perform 1 from public.games_welcome; raise exception 'FAIL anon read welcome cards';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS anon cannot read the welcome table';
end $$;
select pg_temp.ok(public.games_my_welcome((select access_token from t_tok)) ->> 'message' = 'Welcome Asha!', 'RSVP''d player sees their own welcome card');
reset role;
create temp table t_tok2 as select
  (select access_token from public.players where is_plus_one and rsvp_user_id = '00000000-0000-4000-b000-000000000001') as guest,
  (select access_token from public.players where rsvp_user_id is null limit 1) as walkin;
grant select on t_tok2 to anon;
select pg_temp.as_anon();
select pg_temp.ok(public.games_my_welcome((select guest from t_tok2)) is null, 'plus-one does not get the host''s card');
select pg_temp.ok(public.games_my_welcome((select walkin from t_tok2)) is null, 'walk-in (no RSVP) gets no card');
select pg_temp.ok(public.games_my_welcome('nope-nope-nope-nope') is null, 'unknown token gets nothing');
select pg_temp.as_stranger();
do $$ declare n int; begin
  update public.games_welcome set message = 'x'; get diagnostics n = row_count;
  if n <> 0 or exists (select 1 from public.games_welcome) then raise exception 'FAIL stranger can see or change welcome cards'; end if;
  raise notice 'PASS signed-in non-organisers cannot see or change welcome cards';
end $$;
select pg_temp.as_org();
select pg_temp.ok(not exists (select 1 from public.games_welcome where message = 'x'), 'welcome card unchanged');

select pg_temp.as_admin();
select pg_temp.ok((select version from public.game_settings) > 0, 'games changes bump game_settings.version for live screens');
select pg_temp.ok((select count(*) from public.audit_log where organiser_email = 'games-organiser@example.com') > 0, 'audit log records the organiser');
\echo 'All games checks passed.'
