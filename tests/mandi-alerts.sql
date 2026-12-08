-- Run against a local disposable database after applying the Supabase migrations.
begin;

insert into auth.users (id) values
  ('d0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002'),
  ('d0000000-0000-4000-8000-000000000003');

insert into public.devices (id, expo_push_token) values
  ('d0000000-0000-4000-8000-000000000001', null),
  ('d0000000-0000-4000-8000-000000000002', 'ExpoPushToken[pilot_fixture_registered]'),
  ('d0000000-0000-4000-8000-000000000003', 'ExpoPushToken[pilot_fixture_paused]');

insert into public.markets (crop, mandi, district, state)
values ('chilli', 'fixture|Warangal|Warangal APMC', 'Warangal', 'Telangana');

insert into public.alert_rules (device_id, crop, mandi, type, threshold, direction, active)
select d.id, 'chilli', 'fixture|Warangal|Warangal APMC', 'target', 20000, 'above',
  d.id <> 'd0000000-0000-4000-8000-000000000003'
from public.devices d
where d.id in (
  'd0000000-0000-4000-8000-000000000001',
  'd0000000-0000-4000-8000-000000000002',
  'd0000000-0000-4000-8000-000000000003'
);

do $$
declare
  report_day date := (now() at time zone 'Asia/Kolkata')::date;
  market text := 'fixture|Warangal|Warangal APMC';
  disabled_id uuid := 'd0000000-0000-4000-8000-000000000002';
  owner_id uuid := 'd0000000-0000-4000-8000-000000000010';
  next_owner uuid := 'd0000000-0000-4000-8000-000000000011';
  import_time timestamptz := now() - interval '1 hour';
  events_added integer;
begin
  for attempt in 1..2 loop
    insert into public.prices (date, crop, mandi, district, min, max, modal)
    values (report_day, 'chilli', market, 'Warangal', 14000, 25551, 21500)
    on conflict (date, crop, mandi) do update set modal = excluded.modal;

    events_added := public.queue_mandi_alerts(report_day, now());
    if events_added <> (case when attempt = 1 then 2 else 0 end) then
      raise exception 'Unexpected match count on attempt %: %', attempt, events_added;
    end if;
  end loop;

  if (select count(*) from public.prices p where p.mandi = market) <> 1 then
    raise exception 'Replay inserted duplicate price rows';
  end if;
  if (select count(*) from public.alert_events e where e.mandi = market and e.status = 'in_app') <> 1
      or (select count(*) from public.alert_events e where e.mandi = market and e.status = 'queued') <> 1 then
    raise exception 'Expected one permission-denied in-app alert and one queued push; a paused rule must not fire';
  end if;

  -- The app uses register_device with keep_existing_token=false for a denied permission or disabled app switch.
  perform set_config('request.jwt.claim.sub', disabled_id::text, true);
  perform public.register_device('te', null, false);
  if exists (select from public.claim_mandi_push() p where p.device_id = disabled_id) then
    raise exception 'A disabled device must not receive its queued push';
  end if;
  if not exists (select from public.alert_events e where e.device_id = disabled_id
      and e.status = 'in_app' and e.target_token is null) then
    raise exception 'A disabled device must keep the alert in the app';
  end if;

  if not public.try_mandi_job('daily', owner_id) then
    raise exception 'Could not acquire the fixture daily lease';
  end if;
  update public.mandi_job_runs set last_successful_import_at = import_time,
    outcome = 'error', finished_at = now(), lease_until = now()
  where job = 'daily' and owner = owner_id;
  if not public.try_mandi_job('daily', next_owner) then
    raise exception 'Could not reacquire the released fixture daily lease';
  end if;
  if not exists (select from public.mandi_job_runs where job = 'daily' and owner = next_owner
      and outcome = 'running' and last_successful_import_at = import_time) then
    raise exception 'Push failure or lease acquisition lost the last successful import timestamp';
  end if;
end;
$$;

rollback;
