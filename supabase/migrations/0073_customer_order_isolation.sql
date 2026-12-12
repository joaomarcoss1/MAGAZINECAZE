create function public.current_customer_order_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select public.privacy_order_ids((select auth.uid()))
$$;

revoke execute on function public.current_customer_order_ids() from public, anon, authenticated;
grant execute on function public.current_customer_order_ids() to authenticated;

alter policy "pedidos: dono lê" on public.orders to authenticated
  using (id in (select public.current_customer_order_ids()) or (select public.is_admin()));

alter policy "itens: dono lê" on public.order_items to authenticated
  using (order_id in (select public.current_customer_order_ids()) or (select public.is_admin()));

alter policy "acessos: dono lê" on public.entitlements to authenticated
  using (order_id in (select public.current_customer_order_ids()) or (select public.is_admin()));

create function public.my_customer_orders() returns setof public.orders
language sql stable set search_path = '' as $$
  select o.* from public.orders o where o.id in (select public.current_customer_order_ids())
$$;

revoke execute on function public.my_customer_orders() from public, anon, authenticated;
grant execute on function public.my_customer_orders() to authenticated;
