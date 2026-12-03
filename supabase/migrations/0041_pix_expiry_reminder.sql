alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','delivered','undelivered','paused','suspended',
    'shipment_cancelled','whatsapp_pix','whatsapp_shipped','pix_expiring')
    or event ~ '^fiscal_[0-9a-f]{32}$' or event ~ '^access_[0-9]+$');

create function public.queue_pix_expiry_email() returns trigger
language plpgsql set search_path = '' as $$
declare expiry text := new.payment_data->'pix'->>'expiresAt';
begin
  if not pg_input_is_valid(expiry, 'timestamp with time zone') or expiry::timestamptz <= now() then return new; end if;
  insert into public.order_notifications(order_id,event,available_at)
  values(new.id,'pix_expiring',greatest(now(),expiry::timestamptz - interval '10 minutes')) on conflict do nothing;
  return new;
end;
$$;

create trigger orders_queue_pix_expiry_email after update of payment_data on public.orders for each row
when (new.status = 'pending' and new.payment_method = 'pix' and new.customer->>'pixReminder' = 'true'
  and new.payment_data->'pix'->>'expiresAt' is not null and old.payment_data->'pix' is distinct from new.payment_data->'pix')
execute function public.queue_pix_expiry_email();

revoke execute on function public.queue_pix_expiry_email() from public, anon, authenticated;
