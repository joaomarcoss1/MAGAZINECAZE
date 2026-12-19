insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fiscal-files','fiscal-files',false,2621440,array['application/pdf','application/xml'])
on conflict (id) do nothing;

create table public.customer_invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('nfe','nfse','nfsen')),
  number text not null check (number ~ '^[A-Za-z0-9-]{1,40}$'),
  pdf_path text not null,
  xml_path text not null,
  published_by uuid references auth.users on delete set null,
  published_at timestamptz,
  unique(order_id,kind,number)
);
create index customer_invoices_order_idx on public.customer_invoices(order_id) where published_at is not null;
alter table public.customer_invoices enable row level security;
revoke all on public.customer_invoices from public, anon, authenticated;
grant select on public.customer_invoices to service_role;

alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','delivered','undelivered','paused','suspended',
    'shipment_cancelled','whatsapp_pix','whatsapp_shipped') or event ~ '^fiscal_[0-9a-f]{32}$');

create function public.reserve_customer_invoice(p_order uuid, p_kind text, p_number text, p_digest text, p_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invoice_id uuid;
  prefix text := p_order::text || '/' || p_digest;
begin
  if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or
    not exists (select 1 from public.profiles where id = p_user and role = 'admin') then return null; end if;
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

create function public.publish_customer_invoice(p_invoice uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  entry public.customer_invoices;
begin
  if not exists (select 1 from public.profiles where id = p_user and role = 'admin') then return false; end if;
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

create function public.customer_invoice_files(p_user uuid,p_invoice uuid default null)
returns table(id uuid,order_number text,kind text,number text,pdf_path text,xml_path text,published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id,o.number,i.kind,i.number,i.pdf_path,i.xml_path,i.published_at
  from public.customer_invoices i join public.orders o on o.id = i.order_id
  where i.published_at is not null and (p_invoice is null or i.id = p_invoice)
    and i.order_id in (select public.privacy_order_ids(p_user))
  order by i.published_at desc
$$;

revoke execute on function public.reserve_customer_invoice(uuid,text,text,text,uuid), public.publish_customer_invoice(uuid,uuid),
  public.customer_invoice_files(uuid,uuid) from public, anon, authenticated;
grant execute on function public.reserve_customer_invoice(uuid,text,text,text,uuid), public.publish_customer_invoice(uuid,uuid),
  public.customer_invoice_files(uuid,uuid) to service_role;
