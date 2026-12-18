alter table public.order_items add column variant_id uuid references public.product_variants(id),
  add column variant_sku text;

create table public.variant_reservations (
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id),
  quantity int not null check (quantity > 0),
  primary key (order_id, variant_id)
);
alter table public.variant_reservations enable row level security;
revoke all on public.variant_reservations from public, anon, authenticated;

create function public.release_variant_stock() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending' and new.status in ('expired','cancelled','refunded') then
    update public.product_variants v set stock = v.stock + r.quantity
      from public.variant_reservations r where r.order_id = new.id and r.variant_id = v.id;
  end if;
  return new;
end;
$$;
create trigger orders_release_variant_stock after update of status on public.orders
for each row execute function public.release_variant_stock();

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
    shipping_cents, total_cents, payment_method, checkout_key, checkout_digest, reserved_until)
  values (p_order->>'number', (p_order->>'user_id')::uuid, p_order->'customer', nullif(p_order->'shipping_address', 'null'),
    (p_order->>'subtotal_cents')::int, (p_order->>'discount_cents')::int, (p_order->>'shipping_cents')::int,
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
create function public.reject_variant_for_kit() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(879652431111);
  if exists (select 1 from public.catalog_kit_components where kit_id = new.product_id or product_id = new.product_id)
    then raise exception 'Não é possível adicionar variações a produtos vinculados a kits.'; end if;
  return new;
end;
$$;
create trigger product_variants_kit_check before insert or update of product_id on public.product_variants
for each row execute function public.reject_variant_for_kit();

create or replace function public.check_kit_component() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(879652431111);
  if not exists(select 1 from public.products where id = new.kit_id and type = 'fisico') or
     not exists(select 1 from public.products where id = new.product_id and type = 'fisico') or
     exists(select 1 from public.product_variants where product_id in (new.kit_id, new.product_id)) or
     exists(select 1 from public.catalog_kit_components where kit_id = new.product_id or product_id = new.kit_id)
  then raise exception 'Kits físicos não podem conter outros kits.'; end if;
  return new;
end;
$$;
