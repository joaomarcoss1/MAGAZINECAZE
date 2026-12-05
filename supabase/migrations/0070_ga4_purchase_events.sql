create table public.ga4_purchase_events (
  order_id uuid primary key references public.orders(id) on delete cascade,
  visitor_id uuid,
  consent_id bigint references public.cookie_consents(id) on delete set null,
  state text not null default 'waiting' check (state in ('waiting','pending','sent','discarded','failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease_id uuid,
  created_at timestamptz not null default now()
);
create index ga4_purchase_ready_idx on public.ga4_purchase_events(available_at,order_id) where state = 'pending';
alter table public.ga4_purchase_events enable row level security;
revoke all on public.ga4_purchase_events from public, anon, authenticated, service_role;

create function public.create_checkout_with_ga4(
  p_order jsonb, p_items jsonb, p_key uuid, p_digest text, p_visitor uuid, p_policy text,
  p_visit text default null, p_tags jsonb default null, p_coupon text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  created_id uuid;
  replay boolean;
  choice public.cookie_consents;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select exists(select 1 from public.orders where checkout_key = p_key) into replay;
  created_id := case
    when p_visit is not null then public.create_checkout_with_visit(p_order,p_items,p_key,p_digest,p_visit,p_tags,p_coupon)
    when p_tags is not null then public.create_checkout_with_campaign(p_order,p_items,p_key,p_digest,p_tags,p_coupon)
    when p_coupon is not null then public.create_checkout_with_coupon(p_order,p_items,p_key,p_digest,p_coupon)
    else public.create_checkout_order(p_order,p_items,p_key,p_digest) end;
  if not replay then
    select * into choice from public.cookie_consents where visitor_id = p_visitor order by id desc limit 1;
    if choice.analytics and choice.policy_version = p_policy and choice.created_at > now() - interval '180 days' then
      insert into public.ga4_purchase_events(order_id,visitor_id,consent_id) values(created_id,p_visitor,choice.id);
    end if;
  end if;
  return created_id;
end;
$$;

create function public.queue_ga4_purchase() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.ga4_purchase_events set state = 'pending', available_at = clock_timestamp()
  where order_id = new.id and state = 'waiting';
  return null;
end;
$$;
create trigger paid_ga4_purchase after update of status on public.orders for each row
when (new.status = 'paid' and old.status is distinct from 'paid') execute function public.queue_ga4_purchase();

create function public.claim_ga4_purchases()
returns table(order_id uuid, lease_id uuid)
language sql security definer set search_path = '' as $$
  with batch as (
    select e.order_id from public.ga4_purchase_events e
    where e.state = 'pending' and e.available_at <= clock_timestamp()
    order by e.available_at, e.order_id limit 10 for update skip locked
  )
  update public.ga4_purchase_events e set available_at = clock_timestamp() + interval '5 minutes', lease_id = gen_random_uuid()
  from batch where e.order_id = batch.order_id returning e.order_id,e.lease_id
$$;

create function public.ga4_purchase_payload(p_order uuid,p_lease uuid,p_policy text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('visitor',e.visitor_id,'order_id',o.id,'paid_at',o.paid_at,
    'shipping_cents',o.shipping_cents,'subtotal_cents',o.subtotal_cents,'discount_cents',o.discount_cents,
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'item_id',coalesce(i.variant_id,i.product_id),'quantity',i.quantity,'unit_price_cents',i.unit_price_cents) order by i.id)
      from public.order_items i where i.order_id = o.id),'[]'::jsonb))
  from public.ga4_purchase_events e join public.orders o on o.id = e.order_id
  join lateral (select c.id,c.analytics,c.policy_version,c.created_at from public.cookie_consents c
    where c.visitor_id = e.visitor_id order by c.id desc limit 1) choice on choice.id = e.consent_id
  where e.order_id = p_order and e.state = 'pending' and e.lease_id = p_lease
    and o.status = 'paid' and o.paid_at > now() - interval '71 hours'
    and choice.analytics and choice.policy_version = p_policy and choice.created_at > now() - interval '180 days'
$$;

create function public.finish_ga4_purchase(p_order uuid,p_lease uuid,p_state text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_state is null or p_state not in ('sent','discarded','failed','retry') then return false; end if;
  update public.ga4_purchase_events
    set state = case when p_state = 'retry' then case when attempts < 4 then 'pending' else 'failed' end else p_state end,
      attempts = attempts + 1, lease_id = null,
      visitor_id = case when p_state = 'retry' and attempts < 4 then visitor_id end,
      consent_id = case when p_state = 'retry' and attempts < 4 then consent_id end
    where order_id = p_order and state = 'pending' and lease_id = p_lease;
  return found;
end;
$$;

revoke execute on function public.queue_ga4_purchase() from public, anon, authenticated;
revoke execute on function public.create_checkout_with_ga4(jsonb,jsonb,uuid,text,uuid,text,text,jsonb,text),
  public.claim_ga4_purchases(), public.ga4_purchase_payload(uuid,uuid,text), public.finish_ga4_purchase(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.create_checkout_with_ga4(jsonb,jsonb,uuid,text,uuid,text,text,jsonb,text),
  public.claim_ga4_purchases(), public.ga4_purchase_payload(uuid,uuid,text), public.finish_ga4_purchase(uuid,uuid,text)
  to service_role;

select cron.schedule('magazinecaze-limpar-ga4','45 6 * * *',
  $job$delete from public.ga4_purchase_events where
    (state in ('waiting','pending') and created_at < now() - interval '7 days')
    or created_at < now() - interval '30 days'$job$);
