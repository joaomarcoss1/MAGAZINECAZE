create function public.operational_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  snapshot jsonb;
  measured timestamptz := now();
begin
  if auth.role() is distinct from 'service_role' and not public.is_admin() then
    raise exception using errcode = '42501', message = 'Acesso negado';
  end if;

  with payment_jobs as (
    select case when status = 'working' then lease_until else available_at end as due
    from public.payment_webhook_jobs where
      (status = 'pending' and available_at <= measured)
      or (status = 'working' and attempts < 10 and lease_until <= measured)
  ),
  queues as (
    select 'payments' as name, count(*) as ready, min(due) as oldest,
      (select count(*) from public.payment_webhook_jobs
        where status = 'failed' or (status = 'working' and attempts >= 10 and lease_until <= measured)) as attention
    from payment_jobs
    union all
    select 'notifications', count(*), min(available_at),
      (select count(*) from public.order_notifications where sent_at is null and attempts >= 12)
    from public.order_notifications where sent_at is null and attempts < 12 and available_at <= measured
    union all
    select 'fiscal', count(*), min(due), (select count(*) from public.fiscal_documents
      where status in ('rejected','review') or cancel_status in ('rejected','review'))
    from (
      select next_check_at as due from public.fiscal_documents where status in ('queued','processing') and next_check_at <= measured
      union all
      select cancel_next_at from public.fiscal_documents where status = 'authorized'
        and cancel_status in ('queued','checking') and cancel_next_at <= measured
    ) active_fiscal
    union all
    select 'suppliers', count(*), min(i.due_at), null
    from public.supplier_order_items i join public.orders o on o.id = i.order_id
    where o.status = 'paid' and i.status in ('pending','forwarded') and i.due_at <= measured
    union all
    select 'imports', count(*), min(queued_at), null
    from public.catalog_imports where status = 'queued'
  )
  select jsonb_build_object(
    'measured_at', measured,
    'queues', (select jsonb_agg(jsonb_build_object(
      'name', q.name, 'ready', q.ready, 'attention', q.attention,
      'oldest_seconds', case when q.oldest is not null then greatest(0,floor(extract(epoch from measured - q.oldest))) end
    ) order by q.name) from queues q),
    'paid_without_published_invoice', (select count(*) from public.orders o
      where o.status = 'paid' and o.paid_at between measured - interval '30 days' and measured - interval '24 hours'
        and not exists(select 1 from public.customer_invoices i where i.order_id = o.id and i.published_at is not null))
  ) into snapshot;
  return snapshot;
end;
$$;
revoke execute on function public.operational_status() from public, anon, authenticated, service_role;
grant execute on function public.operational_status() to authenticated, service_role;
