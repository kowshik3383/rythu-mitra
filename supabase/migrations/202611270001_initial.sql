create table public.devices (
  id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  expo_push_token text unique check (expo_push_token is null or expo_push_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,100}\]$'),
  locale text not null default 'te' check (locale in ('te', 'en')),
  last_seen timestamptz not null default now()
);

create table public.markets (
  crop text check (crop in ('chilli', 'cotton')),
  mandi text,
  district text not null,
  state text not null,
  primary key (crop, mandi)
);

create table public.prices (
  date date,
  crop text,
  mandi text,
  district text not null,
  min numeric(12,2) not null,
  max numeric(12,2) not null,
  modal numeric(12,2) not null,
  primary key (date, crop, mandi),
  foreign key (crop, mandi) references public.markets (crop, mandi),
  check (min >= 1 and min <= modal and modal <= max and max <= 10000000)
);
create index prices_market_date on public.prices (crop, mandi, date desc);

create table public.forecasts (
  crop text,
  mandi text,
  target_date date,
  yhat numeric(12,2) not null,
  lo numeric(12,2) not null,
  hi numeric(12,2) not null,
  method text not null,
  generated_at timestamptz not null,
  observed_date date not null,
  primary key (crop, mandi, target_date),
  foreign key (crop, mandi) references public.markets (crop, mandi),
  check (lo >= 0 and lo <= yhat and yhat <= hi and target_date > observed_date)
);
create index forecasts_retention on public.forecasts (target_date);

create table public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.devices (id) on delete cascade default auth.uid(),
  crop text not null,
  mandi text not null,
  type text not null check (type in ('target', 'forecast')),
  threshold numeric(12,2) not null check (threshold > 0 and threshold <= 10000000),
  direction text not null check (direction in ('above', 'below')),
  active boolean not null default true,
  last_fired_at timestamptz,
  created_at timestamptz not null default now(),
  check (type <> 'forecast' or threshold <= 100),
  unique (device_id, crop, mandi, type, direction, threshold),
  foreign key (crop, mandi) references public.markets (crop, mandi)
);
create index rules_owner on public.alert_rules (device_id, created_at desc);
create index rules_active_market on public.alert_rules (crop, mandi, type, last_fired_at) where active;

create table public.alert_events (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid references public.alert_rules (id) on delete set null,
  device_id uuid not null references public.devices (id) on delete cascade,
  crop text not null,
  mandi text not null,
  kind text not null check (kind in ('target', 'rise', 'fall')),
  amount numeric(12,2) not null,
  sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  message text not null,
  status text not null check (status in ('in_app', 'queued', 'sending', 'ticketed', 'delivered', 'failed', 'expired')),
  target_token text,
  ticket_id text,
  error_code text,
  check (status <> 'ticketed' or ticket_id is not null)
);
create index events_owner on public.alert_events (device_id, sent_at desc);
create index events_pending on public.alert_events (status, updated_at) where status in ('queued', 'sending', 'ticketed');
create index events_retention on public.alert_events (sent_at);

create table public.mandi_job_runs (
  job text primary key check (job in ('daily', 'receipts')),
  owner uuid not null,
  lease_until timestamptz not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text not null check (outcome in ('running', 'ok', 'error'))
);

alter table public.devices enable row level security;
alter table public.markets enable row level security;
alter table public.prices enable row level security;
alter table public.forecasts enable row level security;
alter table public.alert_rules enable row level security;
alter table public.alert_events enable row level security;
alter table public.mandi_job_runs enable row level security;

revoke all on public.devices, public.markets, public.prices, public.forecasts, public.alert_rules,
  public.alert_events, public.mandi_job_runs from anon, authenticated;
grant all on public.devices, public.markets, public.prices, public.forecasts, public.alert_rules,
  public.alert_events, public.mandi_job_runs to service_role;
grant select (id, locale, last_seen) on public.devices to authenticated;
grant select on public.markets, public.prices, public.forecasts, public.alert_rules to authenticated;
grant insert (device_id, crop, mandi, type, threshold, direction), update (active), delete on public.alert_rules to authenticated;
grant select (id, rule_id, device_id, crop, mandi, kind, amount, sent_at, message, status) on public.alert_events to authenticated;

create policy device_owner on public.devices for select to authenticated using ((select auth.uid()) = id);
create policy market_read on public.markets for select to authenticated using (true);
create policy price_read on public.prices for select to authenticated using (true);
create policy forecast_read on public.forecasts for select to authenticated using (true);
create policy own_rules on public.alert_rules for all to authenticated
  using ((select auth.uid()) = device_id) with check ((select auth.uid()) = device_id);
create policy own_events on public.alert_events for select to authenticated using ((select auth.uid()) = device_id);

create function public.register_device(selected_locale text, push_token text, keep_existing_token boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Authentication required'; end if;
  -- A reinstall can produce the same Expo token with a fresh anonymous user.
  if push_token is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(push_token, 112));
    update public.devices set expo_push_token = null where expo_push_token = push_token and id <> caller;
  end if;
  insert into public.devices as device (id, expo_push_token, locale)
  values (caller, push_token, selected_locale)
  on conflict (id) do update set expo_push_token = case when keep_existing_token and push_token is null
    then device.expo_push_token else excluded.expo_push_token end, locale = excluded.locale, last_seen = now();
end;
$$;
revoke all on function public.register_device(text, text, boolean) from public, anon;
grant execute on function public.register_device(text, text, boolean) to authenticated;

create function public.market_snapshot(selected_crop text, selected_mandi text)
returns jsonb language sql stable set search_path = '' as $$
  with today as (select (now() at time zone 'Asia/Kolkata')::date as day),
  history as (
    select p.date, p.min, p.max, p.modal from public.prices p, today
    where p.crop = selected_crop and p.mandi = selected_mandi and p.date between today.day - 29 and today.day
  ), latest as (
    select p.date, p.min, p.max, p.modal from public.prices p, today
    where p.crop = selected_crop and p.mandi = selected_mandi and p.date <= today.day order by p.date desc limit 1
  ), estimate as (
    select f.target_date, f.yhat, f.lo, f.hi, f.method, f.generated_at, f.observed_date
    from public.forecasts f, today, latest
    where f.crop = selected_crop and f.mandi = selected_mandi and f.observed_date = latest.date
      and f.observed_date >= today.day - 3 and f.target_date between today.day and today.day + 7
      and f.generated_at = (select max(g.generated_at) from public.forecasts g
        where g.crop = selected_crop and g.mandi = selected_mandi and g.observed_date = latest.date)
    order by f.target_date limit 7
  )
  select jsonb_build_object(
    'prices', coalesce((select jsonb_agg(history order by history.date) from history), '[]'::jsonb),
    'latest', (select to_jsonb(latest) from latest),
    'forecasts', coalesce((select jsonb_agg(estimate order by estimate.target_date) from estimate), '[]'::jsonb)
  );
$$;
revoke all on function public.market_snapshot(text, text) from public, anon;
grant execute on function public.market_snapshot(text, text) to authenticated;

create function public.try_mandi_job(job_name text, job_owner uuid)
returns boolean language sql set search_path = '' as $$
  with acquired as (
    insert into public.mandi_job_runs as runs (job, owner, lease_until, outcome)
    values (job_name, job_owner, now() + interval '5 minutes', 'running')
    on conflict (job) do update set owner = excluded.owner, lease_until = excluded.lease_until,
      started_at = now(), finished_at = null, outcome = 'running'
    where runs.lease_until <= now()
    returning job
  ) select exists (select from acquired);
$$;

create function public.queue_mandi_alerts(job_day date, run_started timestamptz)
returns integer language sql set search_path = '' as $$
  with latest as materialized (
    select distinct on (crop, mandi) crop, mandi, date, modal
    from public.prices where date between job_day - 3 and job_day
    order by crop, mandi, date desc
  ), estimates as (
    select f.crop, f.mandi, max((f.yhat - p.modal) * 100 / p.modal) as rise,
      max((p.modal - f.yhat) * 100 / p.modal) as fall
    from public.forecasts f join latest p using (crop, mandi)
    where f.target_date between job_day + 1 and job_day + 7 and f.observed_date = p.date and f.generated_at = run_started
    group by f.crop, f.mandi
  ), eligible as (
    select r.id,
      case when r.type = 'target' then p.modal when r.direction = 'above' then e.rise else e.fall end as amount,
      case when r.type = 'target' then 'target' when r.direction = 'above' then 'rise' else 'fall' end as kind
    from public.alert_rules r join latest p using (crop, mandi) left join estimates e using (crop, mandi)
    where r.active and (r.last_fired_at is null or r.last_fired_at <= now() - interval '24 hours')
      and ((r.type = 'target' and p.date = job_day and ((r.direction = 'above' and p.modal >= r.threshold) or (r.direction = 'below' and p.modal <= r.threshold)))
        or (r.type = 'forecast' and ((r.direction = 'above' and e.rise > r.threshold) or (r.direction = 'below' and e.fall > r.threshold))))
    for update of r skip locked
  ), claimed as (
    update public.alert_rules r set last_fired_at = now()
    from eligible e where r.id = e.id
    returning r.id, r.device_id, r.crop, r.mandi, e.kind, round(e.amount, 2) as amount
  ), events as (
    insert into public.alert_events (rule_id, device_id, crop, mandi, kind, amount, message, status, target_token)
    select c.id, c.device_id, c.crop, c.mandi, c.kind, c.amount,
      (case when c.crop = 'chilli' then 'మిర్చి' else 'పత్తి' end) || ' ధర ' ||
      (case c.kind when 'target' then '₹' || trim_scale(c.amount)::text || ' చేరింది'
        when 'rise' then trim_scale(c.amount)::text || '% పెరగవచ్చని అంచనా'
        else trim_scale(c.amount)::text || '% తగ్గవచ్చని అంచనా' end),
      case when d.expo_push_token is null then 'in_app' else 'queued' end, d.expo_push_token
    from claimed c join public.devices d on d.id = c.device_id
    returning id
  ) select count(*)::integer from events;
$$;

create function public.claim_mandi_push()
returns table (id uuid, device_id uuid, target_token text, message text) language plpgsql set search_path = '' as $$
begin
  update public.alert_events e set status = 'in_app', target_token = null, updated_at = now()
  where e.status = 'queued' and not exists (
    select from public.devices d, public.alert_rules r
    where d.id = e.device_id and d.expo_push_token = e.target_token and r.id = e.rule_id and r.active
  );
  return query with batch as (
    select e.id from public.alert_events e where e.status = 'queued' and e.sent_at > now() - interval '24 hours'
    order by e.sent_at, e.id limit 100 for update skip locked
  ) update public.alert_events e set status = 'sending', updated_at = now()
    from batch where e.id = batch.id returning e.id, e.device_id, e.target_token, e.message;
end;
$$;

create function public.prune_mandi_data() returns void language sql set search_path = '' as $$
  delete from public.forecasts where target_date < (now() at time zone 'Asia/Kolkata')::date - 10;
  delete from public.prices where date < (now() at time zone 'Asia/Kolkata')::date - 365;
  delete from public.alert_events where sent_at < now() - interval '90 days';
$$;

revoke all on function public.try_mandi_job(text, uuid), public.queue_mandi_alerts(date, timestamptz),
  public.claim_mandi_push(), public.prune_mandi_data() from public, anon, authenticated;
grant execute on function public.try_mandi_job(text, uuid), public.queue_mandi_alerts(date, timestamptz),
  public.claim_mandi_push(), public.prune_mandi_data() to service_role;
