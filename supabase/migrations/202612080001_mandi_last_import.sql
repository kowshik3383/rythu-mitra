alter table public.mandi_job_runs add column last_successful_import_at timestamptz;

comment on column public.mandi_job_runs.last_successful_import_at is
  'Last daily job that processed price rows, after alert matching and before push delivery.';
