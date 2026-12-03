alter table public.orders add column shipping_service jsonb;

create or replace function public.create_checkout_order(p_order jsonb, p_items jsonb, p_key uuid, p_digest text)
returns uuid language plpgsql set search_path = '' as $$
declare
  existing public.orders;
  order_id uuid;
  line record;
  updated int;
  deadline timestamptz := now() + interval '30 minutes';
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select * into existing from public.orders where checkout_key = p_key;
  if found then
    if existing.checkout_digest is distinct from p_digest then raise exception using errcode = 'P0002', message = 'checkout_key_conflict'; end if;
    return existing.id;
  end if;
  insert into public.orders (number, user_id, customer, shipping_address, subtotal_cents, discount_cents,
    shipping_cents, shipping_service, total_cents, payment_method, checkout_key, checkout_digest, reserved_until)
  values (p_order->>'number', (p_order->>'user_id')::uuid, p_order->'customer', nullif(p_order->'shipping_address', 'null'),
    (p_order->>'subtotal_cents')::int, (p_order->>'discount_cents')::int, (p_order->>'shipping_cents')::int, p_order->'shipping_service',
    (p_order->>'total_cents')::int, p_order->>'payment_method', p_key, p_digest, deadline)
  returning id into order_id;

  for line in select * from jsonb_to_recordset(p_items)
    as i(product_id uuid, slug text, title text, type text, unit_price_cents int, quantity int, variant_id uuid, variant_sku text)
    order by product_id, variant_id
  loop
    if line.variant_id is not null then
      update public.product_variants v set stock = v.stock - line.quantity
        from public.products p
        where p.id = line.product_id and v.id = line.variant_id and v.product_id = p.id
          and p.type = 'fisico' and p.active and p.status = 'active'
          and (p.publish_at is null or p.publish_at <= now()) and v.stock >= line.quantity
          and v.price_cents = line.unit_price_cents
          and not exists (select 1 from public.catalog_kit_components where kit_id = p.id);
      if not found then raise exception using errcode = 'P0001', message = 'insufficient_stock'; end if;
      insert into public.variant_reservations(order_id, variant_id, quantity)
        values (order_id, line.variant_id, line.quantity);
    elsif line.type = 'fisico' then
      if exists (select 1 from public.product_variants where product_id = line.product_id) then
        raise exception using errcode = 'P0001', message = 'variant_required';
      end if;
      update public.products set stock = stock - line.quantity
        where id = line.product_id and type = 'fisico' and active and status = 'active'
          and (publish_at is null or publish_at <= now()) and stock >= line.quantity;
      get diagnostics updated = row_count;
      if updated <> 1 then raise exception using errcode = 'P0001', message = 'insufficient_stock'; end if;
      insert into public.stock_reservations(order_id, product_id, quantity, expires_at)
        values (order_id, line.product_id, line.quantity, deadline)
        on conflict on constraint stock_reservations_pkey do update
        set quantity = public.stock_reservations.quantity + excluded.quantity;
    end if;
    insert into public.order_items(order_id, product_id, slug, title, type, unit_price_cents, quantity, variant_id, variant_sku)
      values (order_id, line.product_id, line.slug, line.title, line.type, line.unit_price_cents, line.quantity, line.variant_id, line.variant_sku);
  end loop;
  return order_id;
end;
$$;
