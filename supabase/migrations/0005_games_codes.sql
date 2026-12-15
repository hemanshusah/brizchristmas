-- 0005: a 4-digit code per player for the shared /me link.
--
-- Every player gets a random code automatically: existing players now, RSVP imports and
-- walk-ins as they are added. It is printed on their card and shown in the console.
-- To open their page on /me, a guest taps their name and types the code.
-- Five wrong codes lock that name until an organiser taps "Reset phone link" in Check-in.
-- Codes never leave the database except to organisers.

alter table public.players
  add column code text not null default lpad((floor(random() * 10000))::int::text, 4, '0')
      check (code ~ '^[0-9]{4}$'),
  add column wrong_tries int not null default 0 check (wrong_tries >= 0);

-- The old claim (name only) is replaced by one that needs the code.
drop function if exists public.games_claim(uuid);

-- Returns {"token": ...} on success, otherwise {"error": "wrong_code" | "locked" | "taken" | "unknown", "tries_left": n}.
create or replace function public.games_claim(p_player_id uuid, p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  p public.players;
  max_tries constant int := 5;
begin
  select * into p from public.players where id = p_player_id and not left_early for update;
  if p.id is null then return jsonb_build_object('error', 'unknown'); end if;
  if p.claimed_at is not null then return jsonb_build_object('error', 'taken'); end if;
  if p.wrong_tries >= max_tries then return jsonb_build_object('error', 'locked'); end if;
  if btrim(coalesce(p_code, '')) <> p.code then
    update public.players set wrong_tries = wrong_tries + 1 where id = p.id;
    return jsonb_build_object('error', case when p.wrong_tries + 1 >= max_tries then 'locked' else 'wrong_code' end,
                              'tries_left', greatest(max_tries - p.wrong_tries - 1, 0));
  end if;
  update public.players set claimed_at = now(), wrong_tries = 0 where id = p.id;
  return jsonb_build_object('token', p.access_token);
end $$;

-- Roster for the name picker: also says which names are locked.
create or replace function public.games_roster()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'claimed', claimed_at is not null,
                                               'locked', wrong_tries >= 5)
                            order by lower(name)), '[]'::jsonb)
  from public.players where not left_early;
$$;

-- Resetting a phone link also clears wrong tries. The code stays the same (it is on their card).
create or replace function public.games_reset_claim(p_player_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.games_require_organiser();
  perform set_config('briz.action', 'Reset a player''s link', true);
  update public.players set access_token = replace(gen_random_uuid()::text, '-', ''), claimed_at = null, wrong_tries = 0
   where id = p_player_id;
end $$;

grant execute on function public.games_claim(uuid, text) to anon, authenticated;
