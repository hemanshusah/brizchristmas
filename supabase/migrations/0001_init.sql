-- Organisers allowlist
create table public.organisers (email text primary key);

create or replace function public.is_organiser()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (select 1 from public.organisers o
                 where lower(o.email) = lower(auth.jwt() ->> 'email'));
$$;

-- Single row of event details
create table public.event_settings (
  id            int primary key default 1 check (id = 1),
  starts_at     timestamptz not null default '2026-12-18 18:00:00+05:45',
  ends_at       timestamptz not null default '2026-12-18 21:30:00+05:45',
  rsvp_deadline timestamptz not null default '2026-12-15 23:59:00+05:45',
  rsvp_open     boolean not null default true,
  venue_name    text,
  venue_area    text,
  venue_map_url text check (venue_map_url is null or venue_map_url like 'https://%'),
  photos_url    text check (photos_url is null or photos_url like 'https://%'),
  updated_at    timestamptz not null default now()
);

create or replace function public.rsvp_is_open()
returns boolean language sql stable security definer set search_path = public as $$
  select rsvp_open and now() <= rsvp_deadline from public.event_settings where id = 1;
$$;

-- Public guest-list data
create table public.rsvps (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  team       text check (char_length(team) <= 40),
  status     text not null check (status in ('yes','maybe','no')),
  food       text check (food in ('veg','nonveg','vegan')),
  plus_one   boolean not null default false,
  plus_name  text check (char_length(plus_name) <= 60),
  plus_food  text check (plus_food in ('veg','nonveg','vegan')),
  song       text check (char_length(song) <= 80),
  photo_ok   boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'no' or food is not null),
  check (not plus_one or (status <> 'no' and plus_food is not null))
);

-- Private: only the guest and organisers can read
create table public.rsvp_private (
  user_id     uuid primary key default auth.uid() references public.rsvps(user_id) on delete cascade,
  spend_range text check (spend_range in ('500-1000','1000-1500','1500-2000')),
  note        text check (char_length(note) <= 300),
  updated_at  timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger rsvps_touch   before update on public.rsvps          for each row execute function public.touch_updated_at();
create trigger private_touch before update on public.rsvp_private   for each row execute function public.touch_updated_at();
create trigger event_touch   before update on public.event_settings for each row execute function public.touch_updated_at();

alter table public.organisers     enable row level security;
alter table public.event_settings enable row level security;
alter table public.rsvps          enable row level security;
alter table public.rsvp_private   enable row level security;

-- organisers: no direct client access (is_organiser() reads it as definer)

-- event_settings
create policy "event readable"   on public.event_settings for select to anon, authenticated using (true);
create policy "organisers edit"  on public.event_settings for update to authenticated
  using (public.is_organiser()) with check (public.is_organiser());

-- rsvps
create policy "guest list readable" on public.rsvps for select to anon, authenticated using (true);
create policy "insert own reply"    on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "update own reply"    on public.rsvps for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "organisers delete"   on public.rsvps for delete to authenticated using (public.is_organiser());

-- rsvp_private
create policy "read own or organiser" on public.rsvp_private for select to authenticated
  using (user_id = auth.uid() or public.is_organiser());
create policy "insert own private"    on public.rsvp_private for insert to authenticated
  with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "update own private"    on public.rsvp_private for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.rsvp_is_open());

-- Live updates
alter publication supabase_realtime add table public.rsvps, public.event_settings, public.rsvp_private;
