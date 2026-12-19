-- Supabase projects may start without default Data API table privileges.
-- Keep customer reads subject to the existing row policies and product column grants.
grant select on public.categories to anon, authenticated, service_role;
grant select (id, full_name, role) on public.profiles to authenticated;
grant select on public.orders, public.order_items, public.entitlements to authenticated;

grant select on public.products, public.profiles, public.orders, public.order_items,
  public.entitlements, public.order_events, public.order_notifications to service_role;
grant insert, update on public.products to service_role;
grant update (payment_id, payment_data, reconciled_at) on public.orders to service_role;
grant update (sent_at) on public.order_notifications to service_role;
