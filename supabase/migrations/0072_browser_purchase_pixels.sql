alter table public.checkout_conversion_events add column event_key uuid;
alter table public.checkout_conversion_events alter column event_key set default gen_random_uuid();

create table public.checkout_browser_purchases (
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('meta','tiktok')),
  event_key uuid not null default gen_random_uuid(),
  visitor_id uuid,
  consent_id bigint references public.cookie_consents(id) on delete set null,
  handed_off_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(order_id,provider)
);
alter table public.checkout_browser_purchases enable row level security;
revoke all on public.checkout_browser_purchases from public,anon,authenticated,service_role;

create function public.create_checkout_with_browser_purchases(
  p_order jsonb,p_items jsonb,p_key uuid,p_digest text,p_policy text,
  p_analytics_visitor uuid default null,p_marketing_visitor uuid default null,
  p_user_agent text default null,p_fbp text default null,p_fbc text default null,
  p_visit text default null,p_tags jsonb default null,p_coupon text default null,
  p_meta_pixel boolean default false,p_tiktok_pixel boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  created_id uuid;
  replay boolean;
  choice public.cookie_consents;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select exists(select 1 from public.orders where checkout_key = p_key) into replay;
  created_id := public.create_checkout_with_conversions(p_order,p_items,p_key,p_digest,p_policy,
    p_analytics_visitor,case when p_user_agent is not null then p_marketing_visitor end,p_user_agent,p_fbp,p_fbc,
    p_visit,p_tags,p_coupon);
  if not replay then
    select * into choice from public.cookie_consents where visitor_id = p_marketing_visitor order by id desc limit 1;
    if choice.marketing and choice.policy_version = p_policy and choice.created_at > now() - interval '180 days' then
      if p_meta_pixel then
        insert into public.checkout_browser_purchases(order_id,provider,event_key,visitor_id,consent_id)
          select created_id,'meta',s.event_key,p_marketing_visitor,choice.id
          from public.checkout_conversion_events s where s.provider = 'meta' and s.order_id = created_id and s.consent_id = choice.id;
      end if;
      if p_tiktok_pixel then
        insert into public.checkout_browser_purchases(order_id,provider,visitor_id,consent_id)
          values(created_id,'tiktok',p_marketing_visitor,choice.id);
      end if;
    end if;
  end if;
  return created_id;
end;
$$;

create or replace function public.checkout_conversion_payload(p_provider text,p_order uuid,p_lease uuid,p_policy text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('visitor',e.visitor_id,'order_id',o.id,'event_key',e.event_key,'paid_at',o.paid_at,
    'shipping_cents',o.shipping_cents,'subtotal_cents',o.subtotal_cents,'discount_cents',o.discount_cents,
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'item_id',coalesce(i.variant_id,i.product_id),'quantity',i.quantity,'unit_price_cents',i.unit_price_cents) order by i.id)
      from public.order_items i where i.order_id = o.id),'[]'::jsonb))
    || case when p_provider = 'meta' then jsonb_build_object('user_agent',e.user_agent,'fbp',e.browser_id,'fbc',e.click_id)
      else '{}'::jsonb end
  from public.checkout_conversion_events e join public.orders o on o.id = e.order_id
  join lateral (select c.id,c.analytics,c.marketing,c.policy_version,c.created_at from public.cookie_consents c
    where c.visitor_id = e.visitor_id order by c.id desc limit 1) choice on choice.id = e.consent_id
  where e.provider = p_provider and e.order_id = p_order and e.state = 'pending' and e.lease_id = p_lease
    and e.available_at > now() and o.status = 'paid' and choice.policy_version = p_policy
    and choice.created_at > now() - interval '180 days'
    and (p_provider = 'ga4' and choice.analytics and o.paid_at > now() - interval '71 hours'
      or p_provider = 'meta' and choice.marketing and o.paid_at > now() - interval '47 hours' and e.send_started_at is null)
$$;

create function public.claim_browser_purchases(p_order uuid,p_visitor uuid,p_policy text,p_meta boolean,p_tiktok boolean) returns jsonb
language sql security definer set search_path = '' as $$
  with choice as (
    select c.id,c.marketing,c.policy_version,c.created_at from public.cookie_consents c
    where c.visitor_id = p_visitor order by c.id desc limit 1
  ), claimed as (
    update public.checkout_browser_purchases b set handed_off_at = now(),visitor_id = null,consent_id = null
    from public.orders o,choice c
    where b.order_id = p_order and o.id = b.order_id and o.status = 'paid' and o.paid_at > now() - interval '24 hours'
      and b.visitor_id = p_visitor and b.consent_id = c.id and c.marketing and c.policy_version = p_policy
      and c.created_at > now() - interval '180 days' and b.handed_off_at is null
      and (b.provider = 'meta' and p_meta or b.provider = 'tiktok' and p_tiktok)
    returning b.provider,b.event_key,o.subtotal_cents,o.discount_cents,o.shipping_cents
  )
  select coalesce(jsonb_agg(jsonb_build_object('provider',c.provider,'event_id',c.event_key,
    'value',c.subtotal_cents - c.discount_cents + c.shipping_cents,
    'items',coalesce((select jsonb_agg(jsonb_build_object('item_id',coalesce(i.variant_id,i.product_id),
      'quantity',i.quantity,'price',i.unit_price_cents) order by i.id)
      from public.order_items i where i.order_id = p_order),'[]'::jsonb)) order by c.provider),'[]'::jsonb)
  from claimed c
$$;

revoke execute on function public.create_checkout_with_browser_purchases(jsonb,jsonb,uuid,text,text,uuid,uuid,text,text,text,text,jsonb,text,boolean,boolean),
  public.claim_browser_purchases(uuid,uuid,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.create_checkout_with_browser_purchases(jsonb,jsonb,uuid,text,text,uuid,uuid,text,text,text,text,jsonb,text,boolean,boolean),
  public.claim_browser_purchases(uuid,uuid,text,boolean,boolean) to service_role;

select cron.schedule('magazinecaze-limpar-pixels','50 6 * * *',
  $job$delete from public.checkout_browser_purchases where created_at < now() - interval '7 days'$job$);
