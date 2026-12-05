alter table public.ga4_purchase_events rename to checkout_conversion_events;
alter table public.checkout_conversion_events
  add column provider text not null default 'ga4' check (provider in ('ga4','meta')),
  add column user_agent text check (length(user_agent) between 1 and 512),
  add column browser_id text check (browser_id ~ '^fb[.][0-9]{1,2}[.][0-9]{13}[.][0-9]+$' and length(browser_id) <= 80),
  add column click_id text check (click_id ~ '^fb[.][0-9]{1,2}[.][0-9]{13}[.][a-zA-Z0-9_-]+$' and length(click_id) <= 256),
  add column send_started_at timestamptz,
  drop constraint ga4_purchase_events_pkey,
  add primary key(provider,order_id);

drop index public.ga4_purchase_ready_idx;
create index checkout_conversion_ready_idx on public.checkout_conversion_events(provider,available_at,order_id) where state = 'pending';
create index checkout_conversion_order_idx on public.checkout_conversion_events(order_id);

create function public.create_checkout_with_conversions(
  p_order jsonb,p_items jsonb,p_key uuid,p_digest text,p_policy text,
  p_analytics_visitor uuid default null,p_marketing_visitor uuid default null,
  p_user_agent text default null,p_fbp text default null,p_fbc text default null,
  p_visit text default null,p_tags jsonb default null,p_coupon text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  created_id uuid;
  replay boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select exists(select 1 from public.orders where checkout_key = p_key) into replay;
  created_id := case
    when p_visit is not null then public.create_checkout_with_visit(p_order,p_items,p_key,p_digest,p_visit,p_tags,p_coupon)
    when p_tags is not null then public.create_checkout_with_campaign(p_order,p_items,p_key,p_digest,p_tags,p_coupon)
    when p_coupon is not null then public.create_checkout_with_coupon(p_order,p_items,p_key,p_digest,p_coupon)
    else public.create_checkout_order(p_order,p_items,p_key,p_digest) end;
  if not replay then
    insert into public.checkout_conversion_events(provider,order_id,visitor_id,consent_id,user_agent,browser_id,click_id)
    select candidate.provider,created_id,candidate.visitor,choice.id,candidate.agent,candidate.browser,candidate.click
    from (values ('ga4',p_analytics_visitor,null::text,null::text,null::text),('meta',p_marketing_visitor,p_user_agent,p_fbp,p_fbc))
      candidate(provider,visitor,agent,browser,click)
    cross join lateral (
      select c.id,c.analytics,c.marketing,c.policy_version,c.created_at from public.cookie_consents c
      where c.visitor_id = candidate.visitor order by c.id desc limit 1
    ) choice
    where choice.policy_version = p_policy and choice.created_at > now() - interval '180 days'
      and (candidate.provider = 'ga4' and choice.analytics
        or candidate.provider = 'meta' and choice.marketing and length(candidate.agent) between 1 and 512);
  end if;
  return created_id;
end;
$$;

create or replace function public.create_checkout_with_ga4(
  p_order jsonb,p_items jsonb,p_key uuid,p_digest text,p_visitor uuid,p_policy text,
  p_visit text default null,p_tags jsonb default null,p_coupon text default null
) returns uuid language sql security definer set search_path = '' as $$
  select public.create_checkout_with_conversions(p_order,p_items,p_key,p_digest,p_policy,p_visitor,
    null,null,null,null,p_visit,p_tags,p_coupon)
$$;

create or replace function public.queue_ga4_purchase() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.checkout_conversion_events set state = 'pending',available_at = clock_timestamp()
  where order_id = new.id and state = 'waiting';
  return null;
end;
$$;

create function public.claim_checkout_conversions(p_provider text)
returns table(order_id uuid,lease_id uuid)
language sql security definer set search_path = '' as $$
  with batch as (
    select e.order_id from public.checkout_conversion_events e
    where e.provider = p_provider and e.state = 'pending' and e.send_started_at is null and e.available_at <= clock_timestamp()
    order by e.available_at,e.order_id limit 10 for update skip locked
  )
  update public.checkout_conversion_events e set available_at = clock_timestamp() + interval '5 minutes',lease_id = gen_random_uuid()
  from batch where e.provider = p_provider and e.order_id = batch.order_id returning e.order_id,e.lease_id
$$;

create or replace function public.claim_ga4_purchases()
returns table(order_id uuid,lease_id uuid)
language sql security definer set search_path = '' as $$
  select * from public.claim_checkout_conversions('ga4')
$$;

create function public.checkout_conversion_payload(p_provider text,p_order uuid,p_lease uuid,p_policy text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('visitor',e.visitor_id,'order_id',o.id,'paid_at',o.paid_at,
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

create or replace function public.ga4_purchase_payload(p_order uuid,p_lease uuid,p_policy text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.checkout_conversion_payload('ga4',p_order,p_lease,p_policy)
$$;

-- Reserve one dispatch even when the Meta request succeeds and the worker exits before recording the response.
create function public.start_meta_purchase(p_order uuid,p_lease uuid,p_policy text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  payload jsonb;
begin
  perform 1 from public.checkout_conversion_events where provider = 'meta' and order_id = p_order for update;
  payload := public.checkout_conversion_payload('meta',p_order,p_lease,p_policy);
  if payload is not null then
    update public.checkout_conversion_events set send_started_at = clock_timestamp()
    where provider = 'meta' and order_id = p_order;
  end if;
  return payload;
end;
$$;

create function public.finish_checkout_conversion(p_provider text,p_order uuid,p_lease uuid,p_state text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_state is null or p_state not in ('sent','discarded','failed','retry') then return false; end if;
  update public.checkout_conversion_events
    set state = case when p_state = 'retry'
        then case when attempts < 4 and send_started_at is null then 'pending' else 'failed' end else p_state end,
      attempts = attempts + 1,lease_id = null,
      visitor_id = case when p_state = 'retry' and attempts < 4 and send_started_at is null then visitor_id end,
      consent_id = case when p_state = 'retry' and attempts < 4 and send_started_at is null then consent_id end,
      user_agent = case when p_state = 'retry' and attempts < 4 and send_started_at is null then user_agent end,
      browser_id = case when p_state = 'retry' and attempts < 4 and send_started_at is null then browser_id end,
      click_id = case when p_state = 'retry' and attempts < 4 and send_started_at is null then click_id end
    where provider = p_provider and order_id = p_order and state = 'pending' and lease_id = p_lease
      and (p_provider <> 'meta' or case
        when p_state = 'discarded' then send_started_at is null
        when p_state = 'sent' then send_started_at is not null
        else true end);
  return found;
end;
$$;

create or replace function public.finish_ga4_purchase(p_order uuid,p_lease uuid,p_state text) returns boolean
language sql security definer set search_path = '' as $$
  select public.finish_checkout_conversion('ga4',p_order,p_lease,p_state)
$$;

revoke execute on function public.create_checkout_with_conversions(jsonb,jsonb,uuid,text,text,uuid,uuid,text,text,text,text,jsonb,text),
  public.claim_checkout_conversions(text),public.checkout_conversion_payload(text,uuid,uuid,text),
  public.start_meta_purchase(uuid,uuid,text),public.finish_checkout_conversion(text,uuid,uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function public.create_checkout_with_conversions(jsonb,jsonb,uuid,text,text,uuid,uuid,text,text,text,text,jsonb,text),
  public.claim_checkout_conversions(text),public.start_meta_purchase(uuid,uuid,text),public.finish_checkout_conversion(text,uuid,uuid,text)
  to service_role;

select cron.schedule('magazinecaze-limpar-ga4','45 6 * * *',$job$
  update public.checkout_conversion_events set state = 'failed',lease_id = null,
    visitor_id = null,consent_id = null,user_agent = null,browser_id = null,click_id = null
  where provider = 'meta' and state = 'pending' and send_started_at is not null and available_at <= now();
  delete from public.checkout_conversion_events where
    (state in ('waiting','pending') and created_at < now() - interval '7 days')
    or created_at < now() - interval '30 days'
$job$);
