alter table public.customer_invoices
  add column fiscal_document_id uuid references public.fiscal_documents(id) on delete set null unique;

create function public.publish_integrated_customer_invoice(p_invoice uuid,p_document uuid,p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;

  perform 1 from public.customer_invoices i join public.orders o on o.id = i.order_id
    where i.id = p_invoice and o.status in ('paid','refunded') for update of o;
  if not found then return false; end if;

  perform 1 from public.customer_invoices i join public.fiscal_documents d on d.order_id = i.order_id
    where i.id = p_invoice and d.id = p_document and d.environment = 'production' and d.kind = 'nfe'
      and i.kind = d.kind and (d.provider_number is null or i.number = d.provider_number)
      and d.status = 'authorized' and d.cancel_status is null
      and (i.fiscal_document_id is null or i.fiscal_document_id = d.id) for share of d;
  if not found then return false; end if;
  if not public.publish_customer_invoice(p_invoice,p_user) then return false; end if;

  update public.customer_invoices set fiscal_document_id = p_document where id = p_invoice and fiscal_document_id is null;
  return true;
end;
$$;

create function public.customer_invoice_statuses(p_user uuid)
returns table(id uuid,order_number text,kind text,number text,published_at timestamptz,cancelled boolean)
language sql stable security definer set search_path = '' as $$
  select f.id,f.order_number,f.kind,f.number,f.published_at,coalesce(d.status = 'cancelled',false)
  from public.customer_invoice_files(p_user) f
  join public.customer_invoices i on i.id = f.id
  left join public.fiscal_documents d on d.id = i.fiscal_document_id
  order by f.published_at desc
$$;

revoke execute on function public.publish_integrated_customer_invoice(uuid,uuid,uuid),public.customer_invoice_statuses(uuid)
  from public,anon,authenticated;
grant execute on function public.publish_integrated_customer_invoice(uuid,uuid,uuid),public.customer_invoice_statuses(uuid)
  to service_role;
