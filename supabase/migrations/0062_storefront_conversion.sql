create table public.storefront_visits (
  visit_key text primary key check (visit_key ~ '^[a-f0-9]{64}$'),
  started_at timestamptz not null default now()
);
create index storefront_visits_time_idx on public.storefront_visits(started_at);

create table public.order_visits (
  order_id uuid primary key references public.orders(id) on delete cascade,
  visit_key text not null references public.storefront_visits(visit_key) on delete cascade
);
create index order_visits_visit_idx on public.order_visits(visit_key,order_id);
alter table public.storefront_visits enable row level security;
alter table public.order_visits enable row level security;
revoke all on public.storefront_visits, public.order_visits from public, anon, authenticated, service_role;
create function public.register_storefront_visit(p_key text) returns void
language sql security definer set search_path = '' as $$
  insert into public.storefront_visits(visit_key) values(p_key) on conflict (visit_key) do nothing
$$;
revoke execute on function public.register_storefront_visit(text) from public, anon, authenticated;
grant execute on function public.register_storefront_visit(text) to service_role;

create function public.create_checkout_with_visit(
  p_order jsonb, p_items jsonb, p_key uuid, p_digest text, p_visit text,
  p_tags jsonb default null, p_coupon text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  created_id uuid;
  replay boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select exists(select 1 from public.orders where checkout_key = p_key) into replay;
  created_id := case
    when p_tags is not null then public.create_checkout_with_campaign(p_order,p_items,p_key,p_digest,p_tags,p_coupon)
    when p_coupon is not null then public.create_checkout_with_coupon(p_order,p_items,p_key,p_digest,p_coupon)
    else public.create_checkout_order(p_order,p_items,p_key,p_digest) end;
  if not replay then
    insert into public.order_visits(order_id,visit_key)
      select created_id,v.visit_key from public.storefront_visits v
      where v.visit_key = p_visit and v.started_at >= now() - interval '30 minutes';
  end if;
  return created_id;
end;
$$;
revoke execute on function public.create_checkout_with_visit(jsonb,jsonb,uuid,text,text,jsonb,text)
  from public, anon, authenticated;
grant execute on function public.create_checkout_with_visit(jsonb,jsonb,uuid,text,text,jsonb,text) to service_role;

create function public.admin_visit_conversion(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not public.has_staff_area('fiscal') then
    raise exception using errcode = '42501', message = 'Acesso negado';
  end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) then
    raise exception using errcode = '22023', message = 'Período inválido';
  end if;
  if p_to < p_from or p_to - p_from > 365 then
    raise exception using errcode = '22023', message = 'Período inválido';
  end if;
  select jsonb_build_object(
    'visits', count(*),
    'with_order', count(*) filter(where exists (select 1 from public.order_visits l where l.visit_key = v.visit_key)),
    'with_payment', count(*) filter(where exists (
      select 1 from public.order_visits l join public.orders o on o.id = l.order_id
      where l.visit_key = v.visit_key and o.paid_at is not null)))
  into result from public.storefront_visits v
  where v.started_at >= (p_from::timestamp at time zone 'America/Sao_Paulo')
    and v.started_at < ((p_to + 1)::timestamp at time zone 'America/Sao_Paulo');
  return result;
end;
$$;
revoke execute on function public.admin_visit_conversion(date,date) from public, anon, authenticated;
grant execute on function public.admin_visit_conversion(date,date) to authenticated;

select cron.schedule('magazinecaze-limpar-visitas', '15 6 * * *',
  $job$delete from public.storefront_visits where started_at < now() - interval '400 days'$job$);
