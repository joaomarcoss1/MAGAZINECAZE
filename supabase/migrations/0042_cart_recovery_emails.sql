alter table public.customer_carts add column recovery_revision uuid not null default gen_random_uuid(),
  add column recovery_activity_at timestamptz not null default now();

create function public.set_cart_recovery_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.items is distinct from old.items then
    new.recovery_revision := gen_random_uuid();
    new.recovery_activity_at := now();
  else
    new.recovery_revision := old.recovery_revision;
    new.recovery_activity_at := old.recovery_activity_at;
  end if;
  return new;
end;
$$;
create trigger customer_carts_recovery_revision before insert or update on public.customer_carts
for each row execute function public.set_cart_recovery_revision();

create table public.cart_recovery_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  email_enabled boolean not null default false,
  email_consented_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  email_token uuid not null unique default gen_random_uuid()
);
create table public.cart_recovery_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cart_revision uuid not null,
  stage integer not null check (stage in (1,24)),
  available_at timestamptz not null,
  attempts integer not null default 0,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint cart_recovery_unique unique(user_id,cart_revision,stage)
);
create index cart_recovery_jobs_due_idx on public.cart_recovery_jobs(available_at,id) where processed_at is null;
create index cart_recovery_jobs_created_idx on public.cart_recovery_jobs(created_at);

alter table public.cart_recovery_preferences enable row level security;
alter table public.cart_recovery_jobs enable row level security;
revoke all on public.cart_recovery_preferences, public.cart_recovery_jobs from public, anon, authenticated;
grant select, update on public.cart_recovery_preferences, public.cart_recovery_jobs to service_role;

create function public.set_cart_recovery_email(p_user uuid,p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_enabled then
    insert into public.cart_recovery_preferences(user_id,email,email_enabled)
    select u.id,lower(u.email),true from auth.users u
    where u.id = p_user and u.email_confirmed_at is not null and u.email is not null
    on conflict(user_id) do update set email = excluded.email, email_enabled = true,
      email_consented_at = now(), changed_at = now(), email_token = gen_random_uuid()
      where not cart_recovery_preferences.email_enabled or cart_recovery_preferences.email <> excluded.email;
    return exists (select 1 from public.cart_recovery_preferences where user_id = p_user and email_enabled);
  end if;
  update public.cart_recovery_preferences set email_enabled = false, changed_at = now() where user_id = p_user and email_enabled;
  return true;
end;
$$;

create function public.cart_recovery_recipients(p_now timestamptz, p_user uuid default null)
returns table(user_id uuid, cart_revision uuid, stage integer, email text, email_token uuid, due timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.user_id,c.recovery_revision,s.stage,p.email,p.email_token,k.started + s.delay
  from public.cart_recovery_preferences p
  join public.customer_carts c on c.user_id = p.user_id
  join auth.users u on u.id = p.user_id
  cross join lateral (values (greatest(c.recovery_activity_at,p.email_consented_at))) k(started)
  cross join (values (1,interval '1 hour',interval '24 hours'),(24,interval '24 hours',interval '48 hours')) s(stage,delay,deadline)
  where (p_user is null or c.user_id = p_user) and p.email_enabled and lower(u.email) = p.email and u.email_confirmed_at is not null
    and jsonb_array_length(c.items) > 0 and p_now >= k.started + s.delay and p_now < k.started + s.deadline
    and not exists (select 1 from public.orders o where o.user_id = c.user_id and o.created_at >= c.recovery_activity_at)
$$;

create function public.claim_cart_recovery_emails(p_now timestamptz default now())
returns table(id uuid, user_id uuid, cart_revision uuid, stage integer)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cart_recovery_jobs j where j.created_at < p_now - interval '7 days';
  insert into public.cart_recovery_jobs(user_id,cart_revision,stage,available_at)
  select r.user_id,r.cart_revision,r.stage,r.due from public.cart_recovery_recipients(p_now) r
  where not exists (select 1 from public.cart_recovery_jobs j
    where j.user_id = r.user_id and j.cart_revision = r.cart_revision and j.stage = r.stage)
  order by r.due, r.user_id limit 100
  on conflict on constraint cart_recovery_unique do nothing;

  return query
  update public.cart_recovery_jobs j set available_at = p_now + interval '5 minutes', attempts = j.attempts + 1
  from (select q.id from public.cart_recovery_jobs q where q.processed_at is null
    and q.available_at <= p_now and q.attempts < 5 order by q.available_at,q.id limit 12 for update skip locked) batch
  where j.id = batch.id returning j.id,j.user_id,j.cart_revision,j.stage;
end;
$$;

revoke execute on function public.set_cart_recovery_revision(), public.set_cart_recovery_email(uuid,boolean),
  public.cart_recovery_recipients(timestamptz,uuid), public.claim_cart_recovery_emails(timestamptz) from public, anon, authenticated;
grant execute on function public.set_cart_recovery_email(uuid,boolean), public.cart_recovery_recipients(timestamptz,uuid),
  public.claim_cart_recovery_emails(timestamptz) to service_role;
