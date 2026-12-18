alter table public.orders add column shipped_at timestamptz, add column tracking_code text;
alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','whatsapp_pix','whatsapp_shipped'));

create or replace function public.queue_order_notification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'pending' and old.payment_data is null and new.payment_data is not null then
    insert into public.order_notifications(order_id,event) values(new.id,'created') on conflict do nothing;
    if new.payment_method = 'pix' and new.customer->>'whatsappConsent' = 'true' then
      insert into public.order_notifications(order_id,event,available_at)
        values(new.id,'whatsapp_pix',now() + interval '5 minutes') on conflict do nothing;
    end if;
  elsif new.status in ('paid','refunded') and new.status is distinct from old.status then
    insert into public.order_notifications(order_id,event) values(new.id,new.status) on conflict do nothing;
  end if;
  if new.shipped_at is not null and old.shipped_at is null then
    insert into public.order_notifications(order_id,event) values(new.id,'shipped') on conflict do nothing;
    if new.customer->>'whatsappConsent' = 'true' then
      insert into public.order_notifications(order_id,event) values(new.id,'whatsapp_shipped') on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;
drop trigger orders_queue_notification on public.orders;
create trigger orders_queue_notification after update of status,payment_data,shipped_at on public.orders
for each row execute function public.queue_order_notification();

create function public.mark_order_shipped(p_order uuid, p_tracking text)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_tracking is null or p_tracking !~ '^[A-Za-z0-9-]{5,48}$' then return false; end if;
  update public.orders set shipped_at = now(), tracking_code = p_tracking
    where id = p_order and status = 'paid' and shipped_at is null
      and exists (select 1 from public.order_items where order_id = p_order and type = 'fisico');
  return found;
end;
$$;
revoke execute on function public.mark_order_shipped(uuid,text) from public, anon, authenticated;
grant execute on function public.mark_order_shipped(uuid,text) to service_role;
drop function public.claim_order_notifications();
create function public.claim_order_notifications(p_email boolean, p_whatsapp boolean)
returns setof public.order_notifications language sql set search_path = '' as $$
  update public.order_notifications q set available_at = now() + interval '5 minutes', attempts = attempts + 1
  from (select id from public.order_notifications where sent_at is null and available_at <= now() and attempts < 12
    and ((event like 'whatsapp_%' and p_whatsapp) or (event not like 'whatsapp_%' and p_email))
    order by id limit 12 for update skip locked) batch
  where batch.id = q.id returning q.*
$$;
revoke execute on function public.claim_order_notifications(boolean,boolean) from public, anon, authenticated;
grant execute on function public.claim_order_notifications(boolean,boolean) to service_role;
