alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'admin', 'conteudo', 'operador', 'financeiro'));

create or replace function public.has_staff_area(p_area text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid()
      and p_area in ('catalogo','pedidos','fiscal')
      and (p.role = 'admin' or p.role = case p_area
        when 'catalogo' then 'conteudo' when 'pedidos' then 'operador' when 'fiscal' then 'financeiro' end)
  );
$$;

create or replace function public.queue_fiscal_document(p_order uuid, p_kind text, p_payload jsonb, p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;
  perform 1 from public.orders where id = p_order and status = 'paid' for update;
  if not found then return false; end if;

  insert into public.fiscal_documents(order_id, kind, payload, reviewed_by)
    select order_id,p_kind,p_payload,p_user from public.fiscal_cases where order_id = p_order and status = 'paid'
    on conflict(order_id,kind) do update set payload = excluded.payload, reviewed_by = excluded.reviewed_by,
      status = 'queued', next_check_at = now(), attempts = 0
    where public.fiscal_documents.status = 'rejected';
  return found;
end;
$$;

create or replace function public.reserve_customer_invoice(p_order uuid, p_kind text, p_number text, p_digest text, p_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invoice_id uuid;
  prefix text := p_order::text || '/' || p_digest;
begin
  if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or
    not exists (select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return null; end if;
  perform 1 from public.orders where id = p_order and status in ('paid','refunded') and customer->>'email' <> '' for update;
  if not found then return null; end if;
  insert into public.customer_invoices(order_id,kind,number,pdf_path,xml_path)
    values(p_order,p_kind,p_number,prefix || '.pdf',prefix || '.xml')
    on conflict (order_id,kind,number) do nothing
  returning id into invoice_id;
  if found then return invoice_id; end if;
  select id into invoice_id from public.customer_invoices where order_id = p_order and kind = p_kind
    and number = p_number and pdf_path = prefix || '.pdf' and xml_path = prefix || '.xml';
  return invoice_id;
end;
$$;

create or replace function public.publish_customer_invoice(p_invoice uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  entry public.customer_invoices;
begin
  if not exists (select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;
  select * into entry from public.customer_invoices where id = p_invoice;
  if not found then return false; end if;
  perform 1 from public.orders where id = entry.order_id and status in ('paid','refunded') and customer->>'email' <> '' for update;
  if not found then return false; end if;
  if (select count(*) from storage.objects where bucket_id = 'fiscal-files' and name in (entry.pdf_path, entry.xml_path)) <> 2 then return false; end if;
  update public.customer_invoices set published_by = p_user, published_at = now() where id = p_invoice and published_at is null;
  if found then
    insert into public.order_notifications(order_id,event) values(entry.order_id,'fiscal_' || replace(p_invoice::text,'-','')) on conflict do nothing;
  end if;
  return true;
end;
$$;

create or replace function public.queue_order_access_resend(p_order uuid,p_actor uuid,p_key uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  event_key text := 'resend_access_' || replace(p_key::text,'-','');
begin
  if p_key is null or not exists (select 1 from public.profiles p where p.id = p_actor and p.role in ('admin','operador')) then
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
