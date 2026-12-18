create index orders_recent_paid_idx on public.orders(paid_at desc, id) where status = 'paid';

create function public.product_recent_purchases(p_product uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*)
  from public.orders o
  where o.status = 'paid' and o.paid_at > now() - interval '24 hours' and o.paid_at <= now()
    and exists (select 1 from public.order_items i where i.order_id = o.id and i.product_id = p_product)
    and exists (
      select 1 from public.products p where p.id = p_product and p.active and p.status = 'active'
        and (p.publish_at is null or p.publish_at <= now())
    )
$$;

revoke execute on function public.product_recent_purchases(uuid) from public, anon, authenticated;
grant execute on function public.product_recent_purchases(uuid) to anon, authenticated, service_role;
