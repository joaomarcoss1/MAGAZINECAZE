alter table public.products add column license_device_limit integer check (license_device_limit between 1 and 50),
  add constraint products_licensable_type check (type = 'sistema' or license_device_limit is null);
alter table public.order_items add column license_device_limit integer check (license_device_limit between 1 and 50);

create or replace function public.snapshot_access_days() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.type <> 'fisico' then
    select access_days, case when new.type = 'sistema' then license_device_limit end
    into new.access_days, new.license_device_limit from public.products where id = new.product_id;
  end if;
  return new;
end;
$$;

create table public.license_keys (
  entitlement_id bigint primary key references public.entitlements(id) on delete cascade,
  key text not null unique default ('MCZ-' || replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')),
  device_limit integer not null check (device_limit between 1 and 50)
);
create table public.license_activations (
  entitlement_id bigint references public.license_keys(entitlement_id) on delete cascade,
  device_hash text check (device_hash ~ '^[0-9a-f]{64}$'),
  activated_at timestamptz not null default now(),
  primary key (entitlement_id, device_hash)
);

alter table public.license_keys enable row level security;
alter table public.license_activations enable row level security;
revoke all on public.license_keys, public.license_activations from public, anon, authenticated;

create function public.issue_software_license() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.license_keys(entitlement_id, device_limit)
  select new.id, max(i.license_device_limit)
  from public.order_items i
  where i.order_id = new.order_id and i.product_id = new.product_id
    and i.type = 'sistema' and i.license_device_limit is not null
  having count(*) > 0;
  return new;
end;
$$;

create trigger entitlements_issue_software_license after insert on public.entitlements
for each row execute function public.issue_software_license();

create function public.customer_software_licenses(p_user uuid)
returns table(order_number text, product_title text, license_key text, device_limit integer, devices_used bigint, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.number, i.title, l.key, l.device_limit,
    (select count(*) from public.license_activations a where a.entitlement_id = l.entitlement_id),
    e.expires_at
  from public.license_keys l
  join public.entitlements e on e.id = l.entitlement_id
  join public.orders o on o.id = e.order_id
  join lateral (
    select title from public.order_items where order_id = e.order_id and product_id = e.product_id order by id limit 1
  ) i on true
  where o.status = 'paid' and (e.expires_at is null or e.expires_at > now())
    and o.id in (select public.privacy_order_ids(p_user))
  order by o.paid_at desc, l.entitlement_id desc
$$;

create function public.activate_software_license(p_key text, p_product uuid, p_device_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare license public.license_keys;
begin
  if p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$' then return 'unavailable'; end if;

  select l.* into license from public.license_keys l
  join public.entitlements e on e.id = l.entitlement_id
  join public.orders o on o.id = e.order_id
  where l.key = p_key and e.product_id = p_product and o.status = 'paid'
    and (e.expires_at is null or e.expires_at > now())
  for update of o;
  if not found then return 'unavailable'; end if;

  if exists (select 1 from public.license_activations where entitlement_id = license.entitlement_id and device_hash = p_device_hash)
    then return 'active'; end if;
  if (select count(*) from public.license_activations where entitlement_id = license.entitlement_id) >= license.device_limit
    then return 'limit'; end if;

  insert into public.license_activations(entitlement_id, device_hash) values (license.entitlement_id, p_device_hash);
  return 'active';
end;
$$;

revoke execute on function public.issue_software_license(), public.customer_software_licenses(uuid),
  public.activate_software_license(text,uuid,text) from public, anon, authenticated;
grant execute on function public.customer_software_licenses(uuid), public.activate_software_license(text,uuid,text) to service_role;
