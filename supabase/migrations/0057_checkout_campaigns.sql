create table public.order_campaigns (
  order_id uuid primary key references public.orders(id) on delete cascade,
  source text not null check (source ~ '^[a-z0-9][a-z0-9_.-]{0,47}$'),
  medium text check (medium ~ '^[a-z0-9][a-z0-9_.-]{0,47}$'),
  campaign text check (campaign ~ '^[a-z0-9][a-z0-9_.-]{0,47}$')
);
alter table public.order_campaigns enable row level security;
revoke all on public.order_campaigns from public, anon, authenticated, service_role;
grant select on public.order_campaigns to service_role;

create function public.create_checkout_with_campaign(
  p_order jsonb, p_items jsonb, p_key uuid, p_digest text, p_tags jsonb, p_coupon text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  order_id uuid;
  replay boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select exists(select 1 from public.orders where checkout_key = p_key) into replay;
  order_id := case when p_coupon is null then public.create_checkout_order(p_order,p_items,p_key,p_digest)
    else public.create_checkout_with_coupon(p_order,p_items,p_key,p_digest,p_coupon) end;
  if not replay then
    insert into public.order_campaigns(order_id,source,medium,campaign)
      values(order_id, p_tags ->> 'source', p_tags ->> 'medium', p_tags ->> 'name');
  end if;
  return order_id;
end;
$$;
revoke execute on function public.create_checkout_with_campaign(jsonb,jsonb,uuid,text,jsonb,text)
  from public, anon, authenticated;
grant execute on function public.create_checkout_with_campaign(jsonb,jsonb,uuid,text,jsonb,text) to service_role;

create function public.admin_campaign_report(p_from date, p_to date)
returns table(source text, medium text, name text, payments bigint, gross bigint)
language plpgsql stable security definer set search_path = '' as $$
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
  return query
    select a.source, a.medium, a.campaign, count(*), sum(o.total_cents) from public.orders o
    join public.order_campaigns a on a.order_id = o.id
    where o.status = 'paid' and o.paid_at >= (p_from::timestamp at time zone 'America/Sao_Paulo')
      and o.paid_at < ((p_to + 1)::timestamp at time zone 'America/Sao_Paulo')
    group by a.source,a.medium,a.campaign order by 5 desc, a.source,a.medium,a.campaign limit 100;
end;
$$;
revoke execute on function public.admin_campaign_report(date,date) from public, anon, authenticated;
grant execute on function public.admin_campaign_report(date,date) to authenticated;
