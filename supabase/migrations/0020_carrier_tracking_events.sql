alter table public.order_events drop constraint order_events_status_check;
alter table public.order_events add constraint order_events_status_check
  check (status in ('paid','separating','shipped','delivered','returned',
    'undelivered','paused','suspended','shipment_cancelled'));

alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','delivered','undelivered','paused','suspended',
    'shipment_cancelled','whatsapp_pix','whatsapp_shipped'));

create or replace function public.claim_order_notifications(p_email boolean, p_whatsapp boolean)
returns setof public.order_notifications language sql set search_path = '' as $$
  update public.order_notifications q set available_at = now() + interval '5 minutes', attempts = attempts + 1
  from (select n.id from public.order_notifications n
    where n.sent_at is null and n.available_at <= now() and n.attempts < 12
      and ((n.event like 'whatsapp_%' and p_whatsapp) or (n.event not like 'whatsapp_%' and p_email))
      and (n.event <> 'whatsapp_shipped' or exists (
        select 1 from public.orders o where o.id = n.order_id and (o.tracking_code is not null or o.status <> 'paid')))
    order by n.id limit 12 for update skip locked) batch
  where batch.id = q.id returning q.*
$$;

create function public.queue_delivery_notification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.fulfillment_status = 'delivered' and old.fulfillment_status is distinct from 'delivered' then
    insert into public.order_notifications(order_id,event) values(new.id,'delivered') on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger orders_queue_delivery_notification after update of fulfillment_status on public.orders
for each row execute function public.queue_delivery_notification();

create function public.apply_shipping_event(
  p_label uuid, p_sandbox boolean, p_event text, p_tracking text, p_posted_at timestamptz
) returns void language plpgsql set search_path = '' as $$
declare
  shipment public.order_shipping_labels;
  purchase public.orders;
  milestone text;
begin
  if p_event not in ('posted','delivered','undelivered','paused','suspended','cancelled') then return; end if;
  select o.* into purchase from public.orders o join public.order_shipping_labels l on l.order_id = o.id
    where l.provider_id = p_label and l.sandbox = p_sandbox for update of o;
  if not found or purchase.status <> 'paid' or purchase.fulfillment_status is null
    or purchase.fulfillment_status = 'returned' then return; end if;

  select * into shipment from public.order_shipping_labels
    where order_id = purchase.id and provider_id = p_label and sandbox = p_sandbox for update;
  if not found then return; end if;
  if p_tracking ~ '^[A-Za-z0-9-]{5,48}$' and shipment.tracking_code is null then
    update public.order_shipping_labels set tracking_code = p_tracking where order_id = purchase.id;
    shipment.tracking_code := p_tracking;
  end if;

  if purchase.fulfillment_status in ('paid','separating')
    and (p_event in ('posted','delivered') or p_posted_at is not null) then
    update public.orders set fulfillment_status = 'shipped', shipped_at = coalesce(p_posted_at, now()),
      tracking_code = coalesce(tracking_code, shipment.tracking_code) where id = purchase.id returning * into purchase;
  elsif purchase.fulfillment_status in ('shipped','delivered') and purchase.tracking_code is null
    and shipment.tracking_code is not null then
    update public.orders set tracking_code = shipment.tracking_code where id = purchase.id;
  end if;

  if purchase.fulfillment_status <> 'shipped' or p_event = 'posted' then return; end if;
  if p_event = 'delivered' then
    update public.orders set fulfillment_status = 'delivered' where id = purchase.id;
    return;
  end if;
  milestone := case when p_event = 'cancelled' then 'shipment_cancelled' else p_event end;
  if not exists(select 1 from public.order_events where order_id = purchase.id and status = milestone) then
    insert into public.order_events(order_id,status) values(purchase.id,milestone);
  end if;
  insert into public.order_notifications(order_id,event) values(purchase.id,milestone) on conflict do nothing;
end;
$$;

revoke execute on function public.apply_shipping_event(uuid,boolean,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.apply_shipping_event(uuid,boolean,text,text,timestamptz) to service_role;
