-- Games night: a personal welcome card for each person who filled the RSVP.
-- New table only; rsvps / players are not altered.
-- The card is keyed by the RSVP, so it survives "Reset games" (even with players removed).

create table public.games_welcome (
  rsvp_user_id uuid primary key references public.rsvps(user_id) on delete cascade,
  message      text check (char_length(message) <= 2000),
  photo        text check (photo is null or (photo like 'data:image/%' and char_length(photo) <= 700000)),
  updated_at   timestamptz not null default now()
);

alter table public.games_welcome enable row level security;
create policy "organisers all" on public.games_welcome for all to authenticated
  using (public.is_organiser()) with check (public.is_organiser());
revoke all on public.games_welcome from anon, authenticated;
grant select, insert, update, delete on public.games_welcome to authenticated;

create or replace function public.games_welcome_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger games_welcome_touch before update on public.games_welcome
  for each row execute function public.games_welcome_touch();

-- The player's own card, by the device token. Only the RSVP'd person (not their plus-one) gets one.
create or replace function public.games_my_welcome(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p public.players;
  w public.games_welcome;
begin
  if p_token is null or char_length(p_token) not between 16 and 64 then return null; end if;
  select * into p from public.players where access_token = p_token;
  if p.id is null or p.rsvp_user_id is null or p.is_plus_one then return null; end if;
  select * into w from public.games_welcome where rsvp_user_id = p.rsvp_user_id;
  if w.rsvp_user_id is null or (w.message is null and w.photo is null) then return null; end if;
  return jsonb_build_object('name', p.name, 'message', w.message, 'photo', w.photo,
                            'updated_at', w.updated_at);
end $$;

revoke execute on function public.games_my_welcome(text) from public;
grant execute on function public.games_my_welcome(text) to anon, authenticated;
revoke execute on function public.games_welcome_touch() from public, anon, authenticated;
