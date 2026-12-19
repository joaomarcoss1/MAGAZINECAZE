create table public.storefront_visit_events (
  visit_key text not null references public.storefront_visits(visit_key) on delete cascade,
  event text not null check(event in ('view_item','add_to_cart','begin_checkout')),
  primary key(visit_key,event)
);
alter table public.storefront_visit_events enable row level security;
revoke all on public.storefront_visit_events from public, anon, authenticated, service_role;

create function public.record_storefront_event(p_visit text,p_event text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.register_storefront_visit(p_visit);
  insert into public.storefront_visit_events(visit_key,event) values(p_visit,p_event)
  on conflict(visit_key,event) do nothing;
end;
$$;
revoke execute on function public.record_storefront_event(text,text) from public, anon, authenticated;
grant execute on function public.record_storefront_event(text,text) to service_role;

create or replace function public.admin_visit_conversion(p_from date, p_to date) returns jsonb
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
    'with_view_item', count(*) filter(where exists (select 1 from public.storefront_visit_events e where e.visit_key = v.visit_key and e.event = 'view_item')),
    'with_add_to_cart', count(*) filter(where exists (select 1 from public.storefront_visit_events e where e.visit_key = v.visit_key and e.event = 'add_to_cart')),
    'with_begin_checkout', count(*) filter(where exists (select 1 from public.storefront_visit_events e where e.visit_key = v.visit_key and e.event = 'begin_checkout')),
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
