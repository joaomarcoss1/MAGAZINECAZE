create table public.operational_job_health (
  job text primary key check(job in ('payments','reconcile','notifications','fiscal','suppliers','imports')),
  finished_at timestamptz not null,
  succeeded_at timestamptz,
  duration_ms integer not null check(duration_ms between 0 and 600000),
  http_status integer not null check(http_status between 100 and 599),
  failures_in_a_row integer not null check(failures_in_a_row >= 0)
);
alter table public.operational_job_health enable row level security;
revoke all on public.operational_job_health from public, anon, authenticated, service_role;
grant select on public.operational_job_health to authenticated;
create policy admins_read_operational_job_health on public.operational_job_health
  for select to authenticated using (public.is_admin());

create function public.record_operational_job(p_job text,p_duration integer,p_status integer)
returns void language sql security definer set search_path = '' as $$
  insert into public.operational_job_health as health
    (job,finished_at,succeeded_at,duration_ms,http_status,failures_in_a_row)
  values(p_job,clock_timestamp(),case when p_status between 200 and 299 then clock_timestamp() end,
    p_duration,p_status,case when p_status between 200 and 299 then 0 else 1 end)
  on conflict(job) do update set
    finished_at = excluded.finished_at,
    succeeded_at = coalesce(excluded.succeeded_at,health.succeeded_at),
    duration_ms = excluded.duration_ms,
    http_status = excluded.http_status,
    failures_in_a_row = case when excluded.succeeded_at is not null then 0 else health.failures_in_a_row + 1 end
$$;

revoke execute on function public.record_operational_job(text,integer,integer) from public, anon, authenticated;
grant execute on function public.record_operational_job(text,integer,integer) to service_role;
