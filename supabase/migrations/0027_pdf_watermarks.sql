insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('digital-watermarked','digital-watermarked',false,33554432,array['application/pdf'])
on conflict (id) do nothing;

alter table public.orders add column watermark_pending_until timestamptz;
alter table public.privacy_requests add column order_ids_to_purge uuid[] not null default '{}',
  add column purge_after_at timestamptz;

create function public.hold_watermark_generation(p_order uuid, p_email text) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.orders set watermark_pending_until = now() + interval '2 minutes'
    where id = p_order and status = 'paid' and p_email <> '' and customer->>'email' = p_email;
  return found;
end;
$$;
revoke execute on function public.hold_watermark_generation(uuid,text) from public, anon, authenticated;
grant execute on function public.hold_watermark_generation(uuid,text) to service_role;

create or replace function public.prepare_privacy_deletion(p_request uuid, p_reviewer uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ticket public.privacy_requests;
  owned uuid[];
begin
  if not exists (select 1 from public.profiles where id = p_reviewer and role = 'admin') then return 'denied'; end if;
  select * into ticket from public.privacy_requests where id = p_request for update;
  if not found then return 'denied'; end if;
  if ticket.status = 'completed' or (ticket.status = 'processing' and ticket.user_id is null) then return 'done'; end if;
  if ticket.user_id is null or not exists (select 1 from public.profiles where id = ticket.user_id and role = 'customer') then return 'denied'; end if;
  if ticket.status = 'processing' then return 'ready'; end if;

  perform pg_advisory_xact_lock(hashtextextended(ticket.user_id::text, 26));
  owned := array(select public.privacy_order_ids(ticket.user_id));
  perform 1 from public.orders where id = any(owned) order by id for update;
  if exists (select 1 from public.orders o where o.id = any(owned) and (
      o.status = 'pending' or (o.status = 'paid' and coalesce(o.fulfillment_status,'paid') not in ('delivered','returned')
        and exists(select 1 from public.order_items i where i.order_id = o.id and i.type = 'fisico'))))
    or exists (select 1 from public.order_returns r join public.orders o on o.id = r.order_id
      where o.id = any(owned) and o.status = 'paid' and r.status <> 'exchanged') then
    return 'open_orders';
  end if;

  update public.privacy_requests set status = 'processing', reviewed_by = p_reviewer,
    order_ids_to_purge = owned, purge_after_at = (select max(watermark_pending_until) from public.orders where id = any(owned))
    where id = p_request;
  delete from public.customer_carts where user_id = ticket.user_id;
  delete from public.entitlements where user_id = ticket.user_id or order_id = any(owned);
  delete from public.download_logs where user_id = ticket.user_id or order_item_id in
    (select id from public.order_items where order_id = any(owned));
  delete from public.cookie_consents where user_id = ticket.user_id;
  delete from public.order_notifications where order_id = any(owned) and sent_at is null;
  delete from public.order_shipping_labels where order_id = any(owned);
  update public.supplier_order_items set tracking_code = null where order_id = any(owned);
  update public.order_returns set reason = 'Dados minimizados', return_code = null, reverse_label_id = null where order_id = any(owned);
  update public.orders set user_id = null, customer = jsonb_build_object('name','Cliente anonimizado','email','','cpf','','phone',''),
    shipping_address = null, payment_data = null, tracking_code = null, checkout_key = null, checkout_digest = null where id = any(owned);
  return 'ready';
end;
$$;
