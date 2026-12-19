create function public.audit_staff_order_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  actor_header text;
  old_row jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  new_row jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  fields text[];
begin
  if auth.role() is distinct from 'service_role' then return null; end if;
  actor_header := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-caze-audit-actor';
  if actor_header is null or not pg_input_is_valid(actor_header, 'uuid') then return null; end if;
  select p.id into actor from public.profiles p
    where p.id = actor_header::uuid and p.role in ('admin', tg_argv[0], tg_argv[1]);
  if actor is null then return null; end if;

  select array_agg(f.field order by f.field) into fields
    from unnest(tg_argv[2:]) as f(field)
    where old_row -> f.field is distinct from new_row -> f.field;
  if fields is null then return null; end if;

  insert into public.audit_log(actor_id, entity, entity_id, operation, changed_fields)
    values(actor, tg_table_name,
      coalesce((new_row ->> 'order_id')::uuid, (old_row ->> 'order_id')::uuid,
        (new_row ->> 'id')::uuid, (old_row ->> 'id')::uuid), tg_op, fields);
  return null;
end;
$$;
revoke execute on function public.audit_staff_order_write() from public, anon, authenticated, service_role;

create trigger orders_staff_audit after update of status, fulfillment_status, tracking_code on public.orders for each row
execute function public.audit_staff_order_write('operador','financeiro','status','fulfillment_status','tracking_code');
create trigger shipping_labels_staff_audit after insert or update or delete on public.order_shipping_labels for each row
execute function public.audit_staff_order_write('operador','operador','provider_id','sandbox','generation_requested_at','tracking_code');
create trigger order_returns_staff_audit after update on public.order_returns for each row
execute function public.audit_staff_order_write('operador','operador','status','reverse_started_at','reverse_label_id','return_code');
create trigger supplier_order_items_staff_audit after update on public.supplier_order_items for each row
execute function public.audit_staff_order_write('operador','operador','status','tracking_code');
create trigger order_notifications_staff_audit after insert on public.order_notifications for each row
  when (new.requested_by is not null)
execute function public.audit_staff_order_write('operador','operador','event');
create trigger fiscal_documents_staff_audit after insert or update on public.fiscal_documents for each row
execute function public.audit_staff_order_write('financeiro','financeiro','kind','status','payload');
create trigger customer_invoices_staff_audit after insert or update on public.customer_invoices for each row
execute function public.audit_staff_order_write('financeiro','financeiro','kind','number','published_at');

create index audit_log_recent_idx on public.audit_log(occurred_at desc, id desc);
alter table public.audit_log add column request_key uuid;
create unique index audit_log_refund_request_idx on public.audit_log (entity_id, request_key)
  where entity = 'refund_requests' and request_key is not null;

create function public.audit_admin_refund_request(p_order uuid, p_actor uuid, p_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_key is null or not exists (select 1 from public.profiles where id = p_actor and role in ('admin','financeiro'))
    or not exists (select 1 from public.orders where id = p_order and status = 'paid')
  then return false; end if;
  insert into public.audit_log(actor_id,entity,entity_id,operation,changed_fields,request_key)
    values(p_actor,'refund_requests',p_order,'INSERT',array['refund_requested'],p_key)
    on conflict (entity_id,request_key) where entity = 'refund_requests' and request_key is not null do nothing;
  return true;
end;
$$;
revoke execute on function public.audit_admin_refund_request(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.audit_admin_refund_request(uuid,uuid,uuid) to service_role;
