-- Create these two named entries through Supabase Vault before applying this file:
--   mandi_project_url    https://<project-ref>.supabase.co
--   mandi_cron_secret    Same random value as JOB_SECRET in the Edge Function
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if (select count(distinct name) from vault.decrypted_secrets
      where name in ('mandi_project_url', 'mandi_cron_secret') and length(decrypted_secret) > 0) <> 2 then
    raise exception 'Create mandi_project_url and mandi_cron_secret in Supabase Vault first';
  end if;
end;
$$;

-- 19:30 and 20:30 IST. Post-publication time remains configurable in the dashboard.
select cron.schedule('rythu-mandi-daily', '0 14,15 * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'mandi_project_url') || '/functions/v1/ingest-forecast-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mandi_cron_secret')),
    body := '{"mode":"daily"}'::jsonb, timeout_milliseconds := 145000
  );
$job$);

-- Poll Expo receipts independently and drain queued pushes from larger runs.
select cron.schedule('rythu-mandi-receipts', '*/15 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'mandi_project_url') || '/functions/v1/ingest-forecast-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mandi_cron_secret')),
    body := '{"mode":"receipts"}'::jsonb, timeout_milliseconds := 115000
  );
$job$);
