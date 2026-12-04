create table public.payment_webhook_jobs (
  payment_id text primary key check(payment_id ~ '^[0-9]{1,24}$'),
  revision bigint not null default 1,
  status text not null default 'pending' check(status in ('pending','working','done','failed')),
  attempts integer not null default 0,
  received_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  finished_at timestamptz
);
create index payment_webhook_pending_idx on public.payment_webhook_jobs(available_at,payment_id) where status = 'pending';
create index payment_webhook_working_idx on public.payment_webhook_jobs(lease_until,payment_id) where status = 'working';
alter table public.payment_webhook_jobs enable row level security;
revoke all on public.payment_webhook_jobs from public, anon, authenticated, service_role;

create function public.enqueue_payment_webhook(p_payment text) returns void
language sql security definer set search_path = '' as $$
  insert into public.payment_webhook_jobs as job(payment_id) values(p_payment)
  on conflict(payment_id) do update set
    revision = job.revision + 1,
    received_at = now(),
    status = case when job.status = 'working' then 'working' else 'pending' end,
    available_at = case when job.status in ('done','failed') then now() else job.available_at end,
    attempts = case when job.status in ('done','failed') then 0 else job.attempts end,
    finished_at = null
$$;

create function public.claim_payment_webhook_jobs()
returns table(payment_id text, revision bigint, lease_id uuid)
language sql security definer set search_path = '' as $$
  with abandoned as (
    update public.payment_webhook_jobs j set status = 'failed', finished_at = clock_timestamp(), lease_id = null, lease_until = null
    where j.status = 'working' and j.lease_until <= clock_timestamp() and j.attempts >= 10
  ),
  available as (
    select j.payment_id from public.payment_webhook_jobs j
    where (j.status = 'pending' and j.available_at <= clock_timestamp())
      or (j.status = 'working' and j.lease_until <= clock_timestamp() and j.attempts < 10)
    order by case when j.status = 'working' then j.lease_until else j.available_at end, j.payment_id
    limit 12 for update skip locked
  )
  update public.payment_webhook_jobs j
    set status = 'working', lease_id = gen_random_uuid(),
      lease_until = clock_timestamp() + interval '2 minutes', attempts = attempts + 1
  from available a where j.payment_id = a.payment_id
  returning j.payment_id,j.revision,j.lease_id
$$;

create function public.finish_payment_webhook(p_payment text,p_revision bigint,p_lease uuid,p_ok boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.payment_webhook_jobs j set
    status = case
      when j.revision > p_revision then 'pending'
      when p_ok then 'done'
      when j.attempts >= 10 then 'failed'
      else 'pending'
    end,
    attempts = case when j.revision > p_revision then 0 else j.attempts end,
    available_at = case when j.revision > p_revision then clock_timestamp()
      else clock_timestamp() + make_interval(secs => least(1800, 15 * (1 << least(j.attempts, 10)))) end,
    finished_at = case when j.revision = p_revision and (p_ok or j.attempts >= 10) then clock_timestamp() end,
    lease_id = null,
    lease_until = null
  where j.payment_id = p_payment and j.status = 'working' and j.lease_id = p_lease
    and p_revision between 1 and j.revision and p_ok is not null;
  return found;
end;
$$;

revoke execute on function public.enqueue_payment_webhook(text),public.claim_payment_webhook_jobs(),
  public.finish_payment_webhook(text,bigint,uuid,boolean) from public, anon, authenticated;
grant execute on function public.enqueue_payment_webhook(text),public.claim_payment_webhook_jobs(),
  public.finish_payment_webhook(text,bigint,uuid,boolean) to service_role;

select cron.schedule('magazinecaze-limpar-webhooks-processados','35 6 * * *',
  $job$delete from public.payment_webhook_jobs where status = 'done' and finished_at < now() - interval '14 days'$job$);
