alter table public.cart_recovery_preferences
  add column whatsapp_enabled boolean not null default false,
  add column whatsapp_phone text check (whatsapp_phone ~ '^[0-9]{10,11}$'),
  add column whatsapp_consented_at timestamptz,
  add column whatsapp_token uuid not null unique default gen_random_uuid();

alter table public.cart_recovery_jobs drop constraint cart_recovery_unique,
  add column channel text not null default 'email' check (channel in ('email','whatsapp')),
  add constraint cart_recovery_unique unique(user_id,cart_revision,stage,channel);

create function public.cart_recovery_previous_phone(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select o.customer->>'phone' from public.orders o where o.user_id = p_user and o.status = 'paid'
    and o.customer->>'whatsappConsent' = 'true' and o.customer->>'phone' ~ '^[0-9]{10,11}$'
  order by o.created_at desc, o.id limit 1
$$;

create function public.set_cart_recovery_whatsapp(p_user uuid,p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare selected_phone text;
begin
  if not p_enabled then
    update public.cart_recovery_preferences set whatsapp_enabled = false, changed_at = now() where user_id = p_user and whatsapp_enabled;
    return true;
  end if;
  selected_phone := public.cart_recovery_previous_phone(p_user);
  if selected_phone is null then return false; end if;
  insert into public.cart_recovery_preferences(user_id,email,whatsapp_enabled,whatsapp_phone,whatsapp_consented_at)
  select u.id,lower(u.email),true,selected_phone,now() from auth.users u where u.id = p_user and u.email_confirmed_at is not null and u.email is not null
  on conflict(user_id) do update set whatsapp_enabled = true, whatsapp_phone = excluded.whatsapp_phone,
    whatsapp_consented_at = now(), changed_at = now(), whatsapp_token = gen_random_uuid()
    where not cart_recovery_preferences.whatsapp_enabled or cart_recovery_preferences.whatsapp_phone <> excluded.whatsapp_phone;
  return exists (select 1 from public.cart_recovery_preferences where user_id = p_user and whatsapp_enabled);
end;
$$;

create function public.cart_recovery_contacts(p_now timestamptz,p_email boolean,p_whatsapp boolean,p_user uuid default null)
returns table(user_id uuid, cart_revision uuid, stage integer, channel text, contact text, token uuid, due timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.user_id, c.recovery_revision, s.stage, dest.channel, dest.contact, dest.token, k.started + s.delay
  from public.cart_recovery_preferences p
  join public.customer_carts c on c.user_id = p.user_id
  join auth.users u on u.id = p.user_id
  cross join lateral (values
    ('email', p.email, p.email_token, p.email_consented_at, p_email and p.email_enabled and lower(u.email) = p.email),
    ('whatsapp', p.whatsapp_phone, p.whatsapp_token, p.whatsapp_consented_at,
      p_whatsapp and p.whatsapp_enabled and p.whatsapp_phone = public.cart_recovery_previous_phone(p.user_id))
  ) dest(channel,contact,token,consented_at,enabled)
  cross join lateral (values (greatest(c.recovery_activity_at,dest.consented_at))) k(started)
  cross join (values (1,interval '1 hour',interval '24 hours'),(24,interval '24 hours',interval '48 hours')) s(stage,delay,deadline)
  where (p_user is null or c.user_id = p_user) and dest.enabled and dest.consented_at is not null and u.email_confirmed_at is not null
    and jsonb_array_length(c.items) > 0 and p_now >= k.started + s.delay and p_now < k.started + s.deadline
    and not exists (select 1 from public.orders o where o.user_id = c.user_id and o.created_at >= c.recovery_activity_at)
$$;

create or replace function public.cart_recovery_recipients(p_now timestamptz,p_user uuid default null)
returns table(user_id uuid, cart_revision uuid, stage integer, email text, email_token uuid, due timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.user_id,r.cart_revision,r.stage,r.contact,r.token,r.due from public.cart_recovery_contacts(p_now,true,false,p_user) r
$$;

create function public.claim_cart_recovery_jobs(p_email boolean,p_whatsapp boolean,p_now timestamptz default now())
returns table(id uuid,user_id uuid,cart_revision uuid,stage integer,channel text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cart_recovery_jobs j where j.created_at < p_now - interval '7 days';
  insert into public.cart_recovery_jobs(user_id,cart_revision,stage,channel,available_at)
  select r.user_id,r.cart_revision,r.stage,r.channel,r.due from public.cart_recovery_contacts(p_now,p_email,p_whatsapp) r
  where not exists (select 1 from public.cart_recovery_jobs j
    where j.user_id = r.user_id and j.cart_revision = r.cart_revision and j.stage = r.stage and j.channel = r.channel)
  order by r.due, r.user_id limit 100
  on conflict on constraint cart_recovery_unique do nothing;

  return query
  update public.cart_recovery_jobs j set available_at = p_now + interval '5 minutes', attempts = j.attempts + 1
  from (select q.id from public.cart_recovery_jobs q where q.processed_at is null and q.available_at <= p_now
    and ((q.channel = 'email' and p_email and q.attempts < 5) or (q.channel = 'whatsapp' and p_whatsapp and q.attempts = 0))
    order by q.available_at,q.id limit 12 for update skip locked) batch
  where j.id = batch.id returning j.id,j.user_id,j.cart_revision,j.stage,j.channel;
end;
$$;

create or replace function public.claim_cart_recovery_emails(p_now timestamptz default now())
returns table(id uuid,user_id uuid,cart_revision uuid,stage integer)
language sql security definer set search_path = '' as $$
  select j.id,j.user_id,j.cart_revision,j.stage from public.claim_cart_recovery_jobs(true,false,p_now) j
$$;

revoke execute on function public.cart_recovery_previous_phone(uuid), public.set_cart_recovery_whatsapp(uuid,boolean),
  public.cart_recovery_contacts(timestamptz,boolean,boolean,uuid),public.claim_cart_recovery_jobs(boolean,boolean,timestamptz) from public, anon, authenticated;
grant execute on function public.cart_recovery_previous_phone(uuid),public.set_cart_recovery_whatsapp(uuid,boolean),
  public.cart_recovery_contacts(timestamptz,boolean,boolean,uuid),public.claim_cart_recovery_jobs(boolean,boolean,timestamptz) to service_role;
