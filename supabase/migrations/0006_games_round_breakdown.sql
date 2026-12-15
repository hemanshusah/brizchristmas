-- 0006: each player's page also lists what they earned in every finished round.
-- Only sent while scores are visible (same rule as their total), so nothing leaks while hidden.
-- No table changes.

-- One entry per finished scored round, in playing order: round, team, place and points.
-- A round they sat out shows with no team and 0 points.
create or replace function public.games_my_rounds(p_player uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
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
revoke execute on function public.games_my_rounds(uuid) from public, anon, authenticated;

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
