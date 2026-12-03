alter table public.order_notifications add column requested_by uuid references auth.users(id) on delete set null;
alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','delivered','undelivered','paused','suspended',
    'shipment_cancelled','whatsapp_pix','whatsapp_shipped','pix_expiring')
    or event ~ '^fiscal_[0-9a-f]{32}$' or event ~ '^access_[0-9]+$' or event ~ '^resend_access_[0-9a-f]{32}$');

create function public.queue_order_access_resend(p_order uuid,p_actor uuid,p_key uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  event_key text := 'resend_access_' || replace(p_key::text,'-','');
begin
  if p_key is null or not exists (select 1 from public.profiles p where p.id = p_actor and p.role = 'admin') then
    return 'denied';
  end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status <> 'paid' or nullif(btrim(o.customer->>'email'),'') is null or not exists (
    select 1 from public.entitlements e where e.order_id = p_order and (e.expires_at is null or e.expires_at > now())
  ) then return 'unavailable'; end if;

  if exists (
    select 1 from public.order_notifications n where n.order_id = p_order and n.event = event_key
  ) then return 'queued'; end if;

  if exists (
    select 1 from public.order_notifications n where n.order_id = p_order and n.event ~ '^resend_access_'
      and (n.created_at > now() - interval '15 minutes' or (n.sent_at is null and n.attempts < 12))
  ) then return 'recent'; end if;

  insert into public.order_notifications(order_id,event,requested_by) values(p_order,event_key,p_actor);
  return 'queued';
end;
$$;
revoke execute on function public.queue_order_access_resend(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.queue_order_access_resend(uuid,uuid,uuid) to service_role;
