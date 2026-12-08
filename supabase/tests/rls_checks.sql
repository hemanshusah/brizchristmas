-- Security checks for the Briz Christmas RSVP schema (after 0001 + 0002).
--
-- Run in the Supabase SQL editor (or psql as the postgres user). Everything happens
-- inside one transaction that is rolled back at the end, so no test data is left behind.
--
-- Each check prints "PASS …" as a notice, or stops with "FAIL …".
-- It impersonates callers the same way PostgREST does: by switching to the
-- anon / authenticated role and setting request.jwt.claims.

begin;

-- ── Fixtures (as postgres) ───────────────────────────────────────────────
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('00000000-0000-4000-a000-00000000000c', 'authenticated', 'authenticated', 'stranger@example.com', false),
  ('00000000-0000-4000-a000-00000000000d', 'authenticated', 'authenticated', 'rls-organiser@example.com', false);

insert into public.organisers (email) values ('rls-organiser@example.com');
insert into public.event_settings (id) values (1) on conflict do nothing;
update public.event_settings set rsvp_open = true, rsvp_deadline = now() + interval '1 day' where id = 1;

create function pg_temp.act_as(p_role text, p_claims jsonb) returns void language plpgsql as $$
begin
  perform set_config('role', p_role, true);
  perform set_config('request.jwt.claims', p_claims::text, true);
end $$;

-- Two guests, no sign-in, each with their own browser token.
create temp table t_ids (who text primary key, id uuid);
grant all on t_ids to anon, authenticated;

-- ── 1. Guests reply without signing in; each token edits only its own reply ─
select pg_temp.act_as('anon', '{"role":"anon"}');
do $$
declare
  ta text := repeat('a', 64);
  tb text := repeat('b', 64);
  ra jsonb; ra2 jsonb; rb jsonb; mine jsonb;
begin
  ra  := public.submit_rsvp(ta, '{"name":"Guest A","status":"yes","food":"veg"}', '{"spend_range":"500-1000","note":"secret note A"}');
  rb  := public.submit_rsvp(tb, '{"name":"Guest B","status":"maybe","food":"vegan"}', '{"spend_range":"1500-2000","note":"secret note B"}');
  ra2 := public.submit_rsvp(ta, '{"name":"Guest A","status":"yes","food":"nonveg","team":"Design"}', '{"spend_range":"500-1000"}');
  if ra->'rsvp'->>'user_id' <> ra2->'rsvp'->>'user_id' then raise exception 'FAIL 1a: same token created a second reply'; end if;
  if ra2->'rsvp'->>'food' <> 'nonveg' then raise exception 'FAIL 1b: same token could not update its reply'; end if;
  if ra->'rsvp'->>'user_id' = rb->'rsvp'->>'user_id' then raise exception 'FAIL 1c: two tokens share a reply'; end if;

  -- a client-supplied id is ignored: B cannot write into A's reply
  rb := public.submit_rsvp(tb, jsonb_build_object('user_id', ra->'rsvp'->>'user_id', 'name', 'hacked', 'status', 'no'), '{}');
  if rb->'rsvp'->>'user_id' = ra->'rsvp'->>'user_id' then raise exception 'FAIL 1d: guest B wrote into guest A''s reply'; end if;

  mine := public.get_my_rsvp(tb);
  if mine->'rsvp'->>'name' <> 'hacked' or mine->'private' is null then raise exception 'FAIL 1e: get_my_rsvp did not return B''s own reply'; end if;
  if public.get_my_rsvp(repeat('z', 64)) is not null then raise exception 'FAIL 1f: unknown token returned a reply'; end if;
  if public.get_my_rsvp('short') is not null then raise exception 'FAIL 1g: short token accepted'; end if;

  begin
    perform public.submit_rsvp('short', '{"name":"X","status":"no"}', '{}');
    raise exception 'FAIL 1h: short token accepted for submit';
  exception when invalid_parameter_value then null;
  end;

  insert into t_ids values ('a', (ra->'rsvp'->>'user_id')::uuid), ('b', (rb->'rsvp'->>'user_id')::uuid);
  raise notice 'PASS 1: guests reply without sign-in; each token can only create and edit its own reply';
end $$;
reset role;
do $$ begin
  if (select name from public.rsvps where user_id = (select id from t_ids where who = 'a')) <> 'Guest A' then
    raise exception 'FAIL 1i: guest A''s reply was changed';
  end if;
end $$;

-- ── 2. The public sees counts only: no names, notes, spend or tokens ─────
select pg_temp.act_as('anon', '{"role":"anon"}');
do $$
declare n int; s jsonb;
begin
  begin select count(*) into n from public.rsvps;        raise exception 'FAIL 2a: anon can read rsvps';
  exception when insufficient_privilege then null; end;
  begin select count(*) into n from public.rsvp_private; raise exception 'FAIL 2b: anon can read rsvp_private';
  exception when insufficient_privilege then null; end;
  begin select count(*) into n from public.rsvp_tokens;  raise exception 'FAIL 2c: anon can read rsvp_tokens';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.rsvps (name, status) values ('direct', 'no');
    raise exception 'FAIL 2d: anon inserted into rsvps directly';
  exception when insufficient_privilege then null; end;
  begin
    update public.rsvps set name = 'x';
    raise exception 'FAIL 2e: anon updated rsvps directly';
  exception when insufficient_privilege then null; end;

  s := public.rsvp_summary();
  if jsonb_array_length(s) < 2 then raise exception 'FAIL 2f: summary missing replies'; end if;
  if s::text ~* '(Guest A|hacked|secret|name|note|spend)' then raise exception 'FAIL 2g: summary leaks private fields: %', s; end if;
  raise notice 'PASS 2: public sees counts only; reply rows and tokens are unreadable and unwritable directly';
end $$;
reset role;

-- ── 3. Nobody can write after the deadline, or when organisers close RSVPs ─
update public.event_settings set rsvp_deadline = now() - interval '1 minute' where id = 1;
select pg_temp.act_as('anon', '{"role":"anon"}');
do $$ begin
  begin
    perform public.submit_rsvp(repeat('a', 64), '{"name":"Guest A","status":"no"}', '{}');
    raise exception 'FAIL 3a: existing guest updated after the deadline';
  exception when insufficient_privilege then null; end;
  begin
    perform public.submit_rsvp(repeat('c', 64), '{"name":"Latecomer","status":"yes","food":"veg"}', '{}');
    raise exception 'FAIL 3b: new guest replied after the deadline';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 3a: no writes after the deadline';
end $$;
reset role;

update public.event_settings set rsvp_deadline = now() + interval '1 day', rsvp_open = false where id = 1;
select pg_temp.act_as('anon', '{"role":"anon"}');
do $$ begin
  begin
    perform public.submit_rsvp(repeat('a', 64), '{"name":"Guest A","status":"no"}', '{}');
    raise exception 'FAIL 3c: guest updated while RSVPs were closed';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 3b: no writes while organisers have closed RSVPs';
end $$;
reset role;
update public.event_settings set rsvp_open = true where id = 1;

-- ── 4. A signed-in email that is not on the list gets nothing extra ──────
select pg_temp.act_as('authenticated',
  '{"role":"authenticated","sub":"00000000-0000-4000-a000-00000000000c","is_anonymous":false,"email":"stranger@example.com"}');
do $$
declare n int;
begin
  if public.is_organiser() then raise exception 'FAIL 4a: stranger is treated as an organiser'; end if;
  select count(*) into n from public.rsvps;
  if n <> 0 then raise exception 'FAIL 4b: non-organiser read % replies', n; end if;
  select count(*) into n from public.rsvp_private;
  if n <> 0 then raise exception 'FAIL 4c: non-organiser read % private rows', n; end if;
  update public.event_settings set venue_name = 'Hijacked' where id = 1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL 4d: non-organiser edited the event'; end if;
  delete from public.rsvps;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL 4e: non-organiser deleted replies'; end if;
  raise notice 'PASS 4: non-allowlisted email cannot read replies, private data, or edit anything';
end $$;
reset role;

-- ── 5. The allowlisted organiser (any letter case) sees and manages everything ─
select pg_temp.act_as('authenticated',
  '{"role":"authenticated","sub":"00000000-0000-4000-a000-00000000000d","is_anonymous":false,"email":"RLS-Organiser@Example.com"}');
do $$
declare n int;
begin
  if not public.is_organiser() then raise exception 'FAIL 5a: allowlisted organiser rejected'; end if;
  select count(*) into n from public.rsvps where user_id in (select id from t_ids);
  if n <> 2 then raise exception 'FAIL 5b: organiser sees % test replies, expected 2', n; end if;
  select count(*) into n from public.rsvp_private where user_id in (select id from t_ids);
  if n <> 2 then raise exception 'FAIL 5c: organiser sees % private rows, expected 2', n; end if;
  update public.event_settings set venue_name = 'Test Cafe' where id = 1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL 5d: organiser cannot edit the event'; end if;
  delete from public.rsvps where user_id = (select id from t_ids where who = 'b');
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL 5e: organiser cannot delete a reply'; end if;
  raise notice 'PASS 5: organiser can read everything, edit the event and delete replies';
end $$;
reset role;

rollback;
