-- 0007: pause instead of hide.
-- In "auto" mode the leaderboard no longer disappears for the final rounds: it pauses at the
-- scores from before them. Phones and the TV keep showing those standings (so players can work
-- out what they need), and points from the final rounds stay secret until the reveal.
-- Hidden-task points keep counting while paused. "Hidden" (set by an organiser) still hides everything.
-- No table changes.

-- The final rounds that are played in secret: the last N scored rounds that aren't skipped,
-- where N is "hide when rounds left". Empty unless the board is currently paused.
create or replace function public.games_paused_ids()
returns bigint[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}')
  from (select g.id from public.games g, public.game_settings s
         where s.id = 1 and s.scores_visibility = 'auto' and s.reveal_started_at is null
           and g.scored and g.status <> 'skipped' and not public.games_scores_visible()
         order by g.sort_order desc limit (select hide_when_rounds_left from public.game_settings where id = 1)) x;
$$;

-- The standings as they were before the final rounds (same columns and rules as games_board).
create or replace function public.games_board_paused()
returns setof public.games_board language sql stable security definer set search_path = public as $$
with s as (select * from public.game_settings where id = 1),
rp as (
  select tm.player_id,
         sum(case gr.place when 1 then s.pts_first when 2 then s.pts_second when 3 then s.pts_third else 0 end)::int as pts,
         (count(*) filter (where gr.place = 1))::int as firsts
  from public.team_members tm
  join public.games g on g.id = tm.game_id and g.scored and g.status = 'done' and not (g.id = any(public.games_paused_ids()))
  left join public.game_results gr on gr.game_id = tm.game_id and gr.team_index = tm.team_index
  cross join s
  group by tm.player_id
),
b as (
  select p.id as player_id, p.name, p.present, p.left_early,
         coalesce(rp.pts, 0) as round_points,
         ((case when p.task_done then s.pts_task_done else 0 end)
          + (case when p.task_filmed then s.pts_task_filmed else 0 end))::int as task_points,
         coalesce(rp.firsts, 0) as first_places,
         (p.task_done::int + p.task_filmed::int) as task_level
  from public.players p
  cross join s
  left join rp on rp.player_id = p.id
  where p.present or p.left_early or exists (select 1 from public.team_members t where t.player_id = p.id)
)
select b.*,
       b.round_points + b.task_points as total,
       (rank() over w)::int as rank,
       count(*) over (partition by b.round_points + b.task_points, b.first_places, b.task_level) > 1 as tied
from b
window w as (order by b.round_points + b.task_points desc, b.first_places desc, b.task_level desc);
$$;

-- Round lines now carry the game id (used to leave out the paused rounds).
create or replace function public.games_my_rounds(p_player uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', g.id,
           'game', g.name,
           'team', gt.label,
           'team_index', tm.team_index,
           'place', gr.place,
           'points', case when tm.player_id is null then 0
                          else case gr.place when 1 then s.pts_first when 2 then s.pts_second when 3 then s.pts_third else 0 end end)
         order by g.sort_order), '[]'::jsonb)
  from public.games g
  cross join public.game_settings s
  left join public.team_members tm on tm.game_id = g.id and tm.player_id = p_player
  left join public.game_teams gt on gt.game_id = g.id and gt.team_index = tm.team_index
  left join public.game_results gr on gr.game_id = g.id and gr.team_index = tm.team_index
  where s.id = 1 and g.scored and g.status = 'done';
$$;

create or replace function public.games_public()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  s        public.game_settings;
  v_cur    public.games;
  v_stage  int;
  v_vis    boolean;
  v_left   int;
  v_total  int;
  v_board  jsonb;
  v_top5   jsonb;
  v_podium jsonb;
  v_paused boolean;
begin
  select * into s from public.game_settings where id = 1;
  v_stage := public.games_reveal_stage();
  v_vis := case when v_stage is null then public.games_scores_visible() else v_stage = 4 end;
  -- In auto mode the final rounds don't hide the board: it pauses at the scores before them.
  v_paused := not v_vis and v_stage is null and s.scores_visibility = 'auto' and cardinality(public.games_paused_ids()) > 0;

  select * into v_cur from public.games where status = 'live' order by sort_order limit 1;
  if v_cur.id is null then
    select * into v_cur from public.games where status = 'upcoming' order by sort_order limit 1;
  end if;
  select (count(*) filter (where scored and status in ('upcoming', 'live')))::int,
         (count(*) filter (where scored and status <> 'skipped'))::int
    into v_left, v_total from public.games;

  if v_vis and (s.display_mode = 'leaderboard' or v_stage = 4) then
    select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'points', total, 'tied', tied,
                                                 'left_early', left_early) order by rank, lower(name)), '[]'::jsonb)
      into v_board from public.games_board;
  elsif v_vis then -- half-time: top five names, no points
    select coalesce(jsonb_agg(name order by rank, lower(name)), '[]'::jsonb) into v_top5
      from (select * from public.games_board order by rank, lower(name) limit 5) t;
  elsif v_paused and s.display_mode = 'leaderboard' then
    select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'points', total, 'tied', tied,
                                                 'left_early', left_early) order by rank, lower(name)), '[]'::jsonb)
      into v_board from public.games_board_paused();
  elsif v_paused then
    select coalesce(jsonb_agg(name order by rank, lower(name)), '[]'::jsonb) into v_top5
      from (select * from public.games_board_paused() order by rank, lower(name) limit 5) t;
  end if;

  if v_stage between 1 and 3 then
    -- podium places revealed so far: 3rd, then 2nd, then 1st (tied players share a place)
    select coalesce(jsonb_agg(jsonb_build_object('place', place, 'points', points, 'names', names) order by place desc), '[]'::jsonb)
      into v_podium
      from (select dense_rank() over (order by rank) as place, max(total) as points,
                   jsonb_agg(name order by lower(name)) as names
            from public.games_board group by rank) g
     where place <= 3 and place >= 4 - v_stage;
  end if;

  return jsonb_build_object(
    'now', now(),
    'version', s.version,
    'visible', v_vis,
    'paused', v_paused,
    'paused_rounds', case when v_paused then cardinality(public.games_paused_ids()) else 0 end,
    'display_mode', s.display_mode,
    'rounds_left', v_left,
    'rounds_total', v_total,
    'hide_when_rounds_left', s.hide_when_rounds_left,
    'current', case when v_cur.id is null then null else jsonb_build_object(
                 'id', v_cur.id, 'name', v_cur.name, 'status', v_cur.status, 'scored', v_cur.scored,
                 'format', v_cur.format, 'number', (select count(*) from public.games g
                   where g.scored and g.status <> 'skipped' and g.sort_order <= v_cur.sort_order)) end,
    'teams', case when v_cur.id is null then '[]'::jsonb else public.games_teams_json(v_cur.id) end,
    'teams_shown_at', s.teams_shown_at,
    'board', v_board,
    'top5', v_top5,
    'reveal', case when v_stage is null then null else jsonb_build_object(
                'started_at', s.reveal_started_at, 'stage', v_stage, 'podium', coalesce(v_podium, '[]'::jsonb)) end
  );
end $$;

create or replace function public.games_me(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p      public.players;
  v_pub  jsonb;
  v_cur  bigint;
  v_team jsonb;
  v_me   public.games_board;
  v_of   int;
  v_up   record;
  v_score jsonb;
begin
  if p_token is null or char_length(p_token) not between 16 and 64 then return null; end if;
  select * into p from public.players where access_token = p_token;
  if p.id is null then return null; end if;

  v_pub := public.games_public();
  v_cur := (v_pub -> 'current' ->> 'id')::bigint;

  select jsonb_build_object('index', tm.team_index, 'label', gt.label,
           'mates', (select coalesce(jsonb_agg(o.name order by lower(o.name)), '[]'::jsonb)
                     from public.team_members t2 join public.players o on o.id = t2.player_id
                     where t2.game_id = tm.game_id and t2.team_index = tm.team_index and o.id <> p.id))
    into v_team
    from public.team_members tm join public.game_teams gt using (game_id, team_index)
   where tm.game_id = v_cur and tm.player_id = p.id;

  if (v_pub ->> 'visible')::boolean then
    select * into v_me from public.games_board where player_id = p.id;
    select count(*) into v_of from public.games_board;
    if v_me.player_id is not null then
      select rank, total into v_up from public.games_board where rank < v_me.rank order by rank desc limit 1;
      v_score := jsonb_build_object('points', v_me.total, 'rank', v_me.rank, 'of', v_of, 'tied', v_me.tied,
                                    'above_rank', v_up.rank, 'above_points', v_up.total,
                                    'rounds', public.games_my_rounds(p.id), 'task_points', v_me.task_points);
    end if;
  elsif (v_pub ->> 'paused')::boolean then
    -- paused: their score as it stood before the final rounds
    select * into v_me from public.games_board_paused() where player_id = p.id;
    select count(*) into v_of from public.games_board_paused();
    if v_me.player_id is not null then
      select rank, total into v_up from public.games_board_paused() where rank < v_me.rank order by rank desc limit 1;
      v_score := jsonb_build_object('points', v_me.total, 'rank', v_me.rank, 'of', v_of, 'tied', v_me.tied,
                                    'above_rank', v_up.rank, 'above_points', v_up.total, 'paused', true,
                                    'rounds', (select coalesce(jsonb_agg(r), '[]'::jsonb) from jsonb_array_elements(public.games_my_rounds(p.id)) r
                                               where not ((r ->> 'id')::bigint = any(public.games_paused_ids()))),
                                    'task_points', v_me.task_points);
    end if;
  end if;

  return jsonb_build_object(
    'player', jsonb_build_object('name', p.name, 'present', p.present, 'left_early', p.left_early),
    'task', jsonb_build_object('no', p.task_no,
                               'text', (select text from public.hidden_tasks where task_no = p.task_no),
                               'done', p.task_done, 'filmed', p.task_filmed),
    'team', v_team,
    'score', v_score,
    'public', v_pub
  );
end $$;

revoke execute on function public.games_paused_ids(), public.games_board_paused(), public.games_my_rounds(uuid)
  from public, anon, authenticated;
