-- Ephemeral two-player rooms. No Auth users, public tables, Realtime
-- subscriptions, cron jobs or Edge invocations. Run together as one migration.
-- Additive only. Keep legacy rooms, limits, in-flight games and old clients intact.
create schema shared;
create schema xiangqi;
create schema weiqi;
create schema animal_chess;
revoke all on schema xiangqi, weiqi, animal_chess from public, anon, authenticated;
revoke all on schema shared from public, anon, authenticated;
grant usage on schema shared to anon;

create table shared.rooms (
  id bytea primary key,
  game_id text not null check (game_id in ('xiangqi','weiqi','animal_chess')),
  host bytea not null,
  guest bytea,
  expires timestamptz not null,
  offer jsonb,
  answer text,
  mode text not null check (mode in ('waiting','joining','answered','direct','relay')),
  host_seen timestamptz,
  guest_seen timestamptz,
  host_log jsonb,
  guest_log jsonb
);
create index if not exists rooms_expiry on shared.rooms(expires);
create table shared.limits (
  bucket text primary key,
  minute timestamptz not null,
  hits integer not null
);
alter table shared.rooms enable row level security;
alter table shared.limits enable row level security;
-- Even if a schema grant is broadened later, the API roles must still use
-- the narrow room endpoint. No lists, direct reads or direct writes.
drop policy if exists room_clients_blocked on shared.rooms;
create policy room_clients_blocked on shared.rooms as restrictive
  for all to anon, authenticated using (false) with check (false);
drop policy if exists limit_clients_blocked on shared.limits;
create policy limit_clients_blocked on shared.limits as restrictive
  for all to anon, authenticated using (false) with check (false);
revoke all on shared.rooms, shared.limits from public, anon, authenticated;

-- Row locks serialize competing claims. Private keys are random 128-bit capabilities, never returned by this function or stored raw.
create or replace function shared.exchange(
  game_id text, room_id text, seat_key text, action text, payload jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r shared.rooms%rowtype;
  rid bytea;
  seat bytea;
  am_host boolean;
  t timestamptz := clock_timestamp();
  period timestamptz := date_trunc('minute',t);
  source text;
  n integer;
  last_here timestamptz;
  last_there timestamptz;
  own_log jsonb;
  other_log jsonb;
  seq bigint;
  invalid constant jsonb := '{"error":"invalid"}';
  expired constant jsonb := '{"error":"expired"}';
  busy constant jsonb := '{"error":"busy"}';
begin
  if game_id is null or game_id not in ('xiangqi','weiqi','animal_chess') or
     auth.uid() is not null or room_id is null or seat_key is null or
     room_id !~ '^[0-9a-f]{32}$' or seat_key !~ '^[0-9a-f]{32}$' or room_id = seat_key or
     action is null or action not in ('create','claim','read','answer','direct','relay','close') or
     octet_length(payload::text) > 22000 then
    return invalid;
  end if;
  rid := sha256(convert_to(game_id || ':' || room_id,'UTF8'));
  seat := sha256(convert_to(seat_key,'UTF8'));

  if action in ('create','claim') then
    -- Two global buckets bound admission even without a forwarded IP. A
    -- per-minute hash additionally throttles repeats if the gateway supplies one.
    source := nullif(current_setting('request.headers',true),'')::jsonb ->> 'cf-connecting-ip';
    delete from shared.limits where minute < period;
    insert into shared.limits as l values(action,period,1)
      on conflict (bucket) do update set hits = l.hits + 1 returning hits into n;
    if n > (case when action='create' then 90 else 300 end) then return busy; end if;
    if source is not null and length(source) between 2 and 64 then
      insert into shared.limits as l values(action || encode(sha256(convert_to(source||period::text,'UTF8')),'hex'),period,1)
        on conflict (bucket) do update set hits = l.hits + 1 returning hits into n;
      if n > (case when action='create' then 15 else 45 end) then return busy; end if;
    end if;
    -- Opportunistic cleanup also works on a free project with no scheduler.
    delete from shared.rooms where expires <= t;
  end if;

  if action='create' then
    if jsonb_typeof(payload) is distinct from 'object' or
       coalesce(payload->>'id','') !~ '^[0-9a-f]{24}$' or
       (payload->'side' is distinct from '1'::jsonb and payload->'side' is distinct from '2'::jsonb) or
       jsonb_typeof(payload->'moves') is distinct from 'array' or
       length(payload->>'code')>16384 or coalesce(payload->>'code','') !~ '^(YJ1-I-[A-Za-z0-9_-]+)?$' then return invalid; end if;
    if jsonb_array_length(payload->'moves') > 1024 or octet_length((payload->'moves')::text)>5500 then return invalid; end if;
    if exists(select from jsonb_array_elements(payload->'moves') m(v)
              where jsonb_typeof(v) <> 'number' or v::text !~ '^-?[0-9]{1,9}$') then return invalid; end if;
    if (select count(*) from shared.rooms) >= 512 then return busy; end if;
    insert into shared.rooms(id,game_id,host,expires,offer,mode)
      values(rid,game_id,seat,t+interval '10 minutes',jsonb_build_object(
        'id',payload->>'id','side',payload->'side','moves',payload->'moves','code',payload->>'code'
      ),'waiting') on conflict do nothing;
    if not found and not exists(select 1 from shared.rooms where id=rid and host=seat and mode='waiting')
      then return invalid; end if;
    return '{"mode":"waiting"}';
  end if;

  -- Waiting polls do not write, lock or extend a room's lifetime.
  if action='read' then
    select * into r from shared.rooms where id=rid and expires>t;
  else
    select * into r from shared.rooms where id=rid and expires>t for update;
  end if;
  if not found then return expired; end if;
  am_host := r.host=seat;
  if action='claim' then
    if am_host or (r.guest is not null and r.guest<>seat) or r.offer is null then
      return '{"error":"taken"}';
    end if;
    if r.guest is null then
      update shared.rooms set guest=seat,mode='joining',expires=t+interval '90 seconds' where id=rid;
    end if;
    return jsonb_build_object('mode','joining','offer',r.offer);
  end if;
  if not am_host and r.guest is distinct from seat then return expired; end if;
  if action='close' then
    delete from shared.rooms where id=rid;
    return '{"mode":"closed"}';
  end if;
  if action='read' then
    return jsonb_build_object('mode',r.mode,'answer',case when am_host then r.answer end);
  end if;
  if r.guest is null then return invalid; end if;
  if action='answer' then
    if am_host or length(payload->>'code')>16384 or coalesce(payload->>'code','') !~ '^YJ1-A-[A-Za-z0-9_-]+$' then return invalid; end if;
    if r.mode='joining' then
      update shared.rooms set answer=payload->>'code',mode='answered' where id=rid;
      return '{"mode":"answered"}';
    end if;
    return jsonb_build_object('mode',r.mode);
  end if;
  if action='direct' then
    if r.mode='answered' then
      update shared.rooms set mode='direct',offer=null,answer=null,expires=t+interval '6 hours' where id=rid;
      return '{"mode":"direct"}';
    end if;
    return jsonb_build_object('mode',r.mode);
  end if;

  -- Relay is one-way from the moment either peer switches. The last eight
  -- small, sequenced actions per seat allow idempotent retry after packet loss.
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>2600 or
     coalesce(payload->>'seq','') !~ '^[0-9]{1,9}$' or
     coalesce(payload->>'after','') !~ '^[0-9]{1,9}$' or
     jsonb_typeof(payload->'items') is distinct from 'array' then return invalid; end if;
  seq := (payload->>'seq')::bigint;
  if jsonb_array_length(payload->'items') <> least(8,seq) then return invalid; end if;
  if exists(select from jsonb_array_elements(payload->'items') m(v)
            where jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 160) then return invalid; end if;
  if am_host then
    last_here := r.host_seen; last_there := r.guest_seen;
    own_log := r.host_log; other_log := r.guest_log;
  else
    last_here := r.guest_seen; last_there := r.host_seen;
    own_log := r.guest_log; other_log := r.host_log;
  end if;
  if seq > coalesce((own_log->>'seq')::bigint, -1) then
    own_log := jsonb_build_object('seq',seq,'items',payload->'items');
    last_here := null;
  end if;
  if last_here is null or t-last_here > interval '10 seconds' then
    update shared.rooms set
      mode='relay',offer=null,answer=null,expires=t+interval '30 minutes',
      host_seen=case when am_host then t else host_seen end,
      guest_seen=case when not am_host then t else guest_seen end,
      host_log=case when am_host then own_log else host_log end,
      guest_log=case when not am_host then own_log else guest_log end
    where id=rid;
  end if;
  return jsonb_build_object('mode','relay',
    'age',case when last_there is not null then greatest(0,extract(epoch from t-last_there)) end,
    'log',case when (other_log->>'seq')::bigint>(payload->>'after')::bigint then other_log end);
end;
$$;
revoke all on function shared.exchange(text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function shared.exchange(text,text,text,text,jsonb) to anon;

create or replace function public.game_room(game_id text, room_id text, seat_key text, action text, payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select case when game_id = 'gomoku'
    then public.gomoku_room(room_id,seat_key,action,payload)
    else shared.exchange(game_id,room_id,seat_key,action,payload)
  end
$$;
revoke all on function public.game_room(text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.game_room(text,text,text,text,jsonb) to anon;
notify pgrst, 'reload schema';
