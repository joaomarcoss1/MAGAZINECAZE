alter table public.order_returns drop constraint order_returns_kind_check, drop constraint order_returns_reason_check,
  drop constraint order_returns_status_check;
alter table public.order_returns
  add constraint order_returns_kind_check check (kind in ('exchange','return','cancel')),
  add constraint order_returns_reason_check check ((kind = 'cancel' and reason = '') or char_length(btrim(reason)) between 5 and 1200),
  add constraint order_returns_status_check check (status in ('requested','authorized','received','exchanged','approved'));

create or replace function public.request_order_return(p_order uuid, p_user uuid, p_email text, p_kind text, p_reason text)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform 1 from public.orders o where o.id = p_order and o.status = 'paid'
    and (o.user_id = p_user or (o.user_id is null and lower(o.customer->>'email') = lower(p_email)))
    and (
      (p_kind = 'cancel' and (o.fulfillment_status is null or o.fulfillment_status in ('paid','separating'))
        and (coalesce(o.paid_at,o.created_at) at time zone 'America/Sao_Paulo')::date + 7 >= (now() at time zone 'America/Sao_Paulo')::date)
      or (p_kind in ('exchange','return') and o.fulfillment_status = 'delivered'
        and exists (select 1 from public.order_items where order_id = o.id and type = 'fisico')
        and exists (select 1 from public.order_events where order_id = o.id and status = 'delivered'
          and (occurred_at at time zone 'America/Sao_Paulo')::date + 7 >= (now() at time zone 'America/Sao_Paulo')::date))
    )
    for update;
  if not found then return false; end if;

  insert into public.order_returns(order_id,kind,reason) values(p_order,p_kind,p_reason)
    on conflict (order_id) do nothing;
  return found;
end;
$$;

create or replace function public.advance_order_return(p_id uuid, p_next text, p_code text)
returns boolean language plpgsql set search_path = '' as $$
declare
  purchase_id uuid;
begin
  update public.order_returns r set status = p_next, return_code = coalesce(p_code, r.return_code),
    received_at = case when p_next = 'received' then now() else r.received_at end
  where r.id = p_id and (
    (r.status = 'requested' and r.kind = 'cancel' and p_next = 'approved' and p_code is null) or
    (r.status = 'requested' and r.kind <> 'cancel' and p_next = 'authorized' and p_code ~ '^[A-Za-z0-9-]{5,48}$') or
    (r.status = 'authorized' and p_next = 'received' and p_code is null) or
    (r.status = 'received' and r.kind = 'exchange' and p_next = 'exchanged' and p_code is null))
  returning order_id into purchase_id;
  if not found then return false; end if;
  if p_next = 'received' then perform public.advance_order_fulfillment(purchase_id,'returned'); end if;
  return true;
end;
$$;

create or replace function public.claim_supplier_emails() returns setof public.supplier_order_items
language sql set search_path = '' as $$
  update public.supplier_order_items x
  set attempts = x.attempts + 1, available_at = now() + interval '5 minutes',
      first_attempt_at = coalesce(x.first_attempt_at, now())
  from (
    select i.order_item_id from public.supplier_order_items i
    join public.orders o on o.id = i.order_id
    join public.suppliers s on s.id = i.supplier_id
    where i.status = 'pending' and i.channel = 'email' and i.recipient_email = s.order_email
      and s.active and s.dispatch_channel = 'email' and o.status = 'paid'
      and i.available_at <= now() and i.attempts < 8
      and (i.first_attempt_at is null or i.first_attempt_at > now() - interval '23 hours')
      and not exists (select 1 from public.order_returns r where r.order_id = i.order_id and r.kind = 'cancel')
    order by i.available_at, i.order_item_id limit 8 for update of i skip locked
  ) claimed
  where x.order_item_id = claimed.order_item_id returning x.*
$$;

create or replace function public.mark_order_shipped(p_order uuid, p_tracking text)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_tracking is null or p_tracking !~ '^[A-Za-z0-9-]{5,48}$' then return false; end if;
  update public.orders set shipped_at = now(), tracking_code = p_tracking, fulfillment_status = 'shipped'
    where id = p_order and status = 'paid' and fulfillment_status = 'separating' and shipped_at is null
      and not exists (select 1 from public.order_returns r where r.order_id = p_order and r.kind = 'cancel')
      and not exists (select 1 from public.supplier_order_items where order_id = p_order and status in ('pending','forwarded'));
  return found;
end;
$$;
