-- 0002: guests reply without any sign-in.
--
-- Before: each reply belonged to an anonymous Supabase user (auth.uid()).
-- After:  each reply has a random id. The guest's browser keeps a secret edit token;
--         the database stores only its SHA-256 hash in a table no client can read.
--         All guest reads and writes go through three security-definer functions:
--           submit_rsvp(token, rsvp, private)  create or update this browser's reply
--           get_my_rsvp(token)                 this browser's own reply, for pre-filling
--           rsvp_summary()                     counts only; no names leave the database
--         Only organisers (magic-link sign-in, email in public.organisers) can read rows directly.
--
-- Safe to run once on a database that has 0001 applied. Existing replies keep their ids,
-- but their anonymous owners can no longer edit them (they have no token).

-- ── rsvps / rsvp_private: drop the link to auth.users ──────────────────────────────────
drop policy if exists "guest list readable"   on public.rsvps;
drop policy if exists "insert own reply"      on public.rsvps;
drop policy if exists "update own reply"      on public.rsvps;
drop policy if exists "read own or organiser" on public.rsvp_private;
drop policy if exists "insert own private"    on public.rsvp_private;
drop policy if exists "update own private"    on public.rsvp_private;

alter table public.rsvps        drop constraint if exists rsvps_user_id_fkey;
alter table public.rsvps        alter column user_id set default gen_random_uuid();
alter table public.rsvp_private alter column user_id drop default;
comment on column public.rsvps.user_id is 'Reply id (random). Historical name; no longer tied to auth.users.';

-- Organisers read everything; guests read nothing directly.
create policy "organisers read replies" on public.rsvps        for select to authenticated using (public.is_organiser());
create policy "organisers read private" on public.rsvp_private for select to authenticated using (public.is_organiser());
-- ("organisers delete" on rsvps from 0001 stays.)

-- ── edit tokens: hashed, no client access at all ───────────────────────────────────────
create table public.rsvp_tokens (
  token_hash text primary key,
  user_id    uuid not null unique references public.rsvps(user_id) on delete cascade
);
alter table public.rsvp_tokens enable row level security;
revoke all on public.rsvp_tokens from anon, authenticated;

create or replace function public.hash_token(p_token text)
returns text language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

-- ── guest functions ────────────────────────────────────────────────────────────────────
create or replace function public.get_my_rsvp(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rsvp', to_jsonb(r), 'private', to_jsonb(p))
  from public.rsvp_tokens t
  join public.rsvps r on r.user_id = t.user_id
  left join public.rsvp_private p on p.user_id = r.user_id
  where t.token_hash = public.hash_token(p_token)
    and char_length(p_token) >= 32;
$$;

create or replace function public.submit_rsvp(p_token text, p_rsvp jsonb, p_private jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_id   uuid;
  v_hash text;
  v_in   public.rsvps;
  v_out  public.rsvps;
  v_dup  boolean;
begin
  if p_token is null or char_length(p_token) < 32 or char_length(p_token) > 128 then
    raise exception 'invalid token' using errcode = '22023';
  end if;
  if not coalesce(public.rsvp_is_open(), false) then
    raise exception 'RSVPs are closed' using errcode = '42501';
  end if;

  -- Only these fields come from the client; id and timestamps are the database's.
  v_in := jsonb_populate_record(null::public.rsvps, p_rsvp);
  v_hash := public.hash_token(p_token);
  select user_id into v_id from public.rsvp_tokens where token_hash = v_hash;

  if v_id is null then
    insert into public.rsvps (name, team, status, food, plus_one, plus_name, plus_food, song, photo_ok)
    values (btrim(v_in.name), v_in.team, v_in.status, v_in.food, coalesce(v_in.plus_one, false),
            v_in.plus_name, v_in.plus_food, v_in.song, coalesce(v_in.photo_ok, true))
    returning * into v_out;
    insert into public.rsvp_tokens (token_hash, user_id) values (v_hash, v_out.user_id);
  else
    update public.rsvps set
      name = btrim(v_in.name), team = v_in.team, status = v_in.status, food = v_in.food,
      plus_one = coalesce(v_in.plus_one, false), plus_name = v_in.plus_name, plus_food = v_in.plus_food,
      song = v_in.song, photo_ok = coalesce(v_in.photo_ok, true)
    where user_id = v_id
    returning * into v_out;
  end if;

  insert into public.rsvp_private (user_id, spend_range, note)
  values (v_out.user_id, p_private ->> 'spend_range', p_private ->> 'note')
  on conflict (user_id) do update set spend_range = excluded.spend_range, note = excluded.note;

  select exists (
    select 1 from public.rsvps
    where user_id <> v_out.user_id and lower(btrim(name)) = lower(btrim(v_out.name))
  ) into v_dup;

  return jsonb_build_object('rsvp', to_jsonb(v_out), 'duplicate', v_dup);
end $$;

-- Counts for the public page: status, plus-one and food only. No names, teams or songs.
create or replace function public.rsvp_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'status', status, 'plus_one', plus_one, 'food', food, 'plus_food', plus_food)), '[]'::jsonb)
  from public.rsvps;
$$;

revoke execute on function public.submit_rsvp(text, jsonb, jsonb) from public;
revoke execute on function public.get_my_rsvp(text)               from public;
revoke execute on function public.rsvp_summary()                  from public;
grant  execute on function public.submit_rsvp(text, jsonb, jsonb) to anon, authenticated;
grant  execute on function public.get_my_rsvp(text)               to anon, authenticated;
grant  execute on function public.rsvp_summary()                  to anon, authenticated;

-- Guests no longer touch the reply tables directly.
revoke insert, update on public.rsvps, public.rsvp_private from anon, authenticated;
revoke select on public.rsvps, public.rsvp_private from anon;
