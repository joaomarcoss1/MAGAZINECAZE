create table public.catalog_kit_components (
  kit_id uuid not null references public.products(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity int not null check (quantity between 1 and 20),
  primary key (kit_id, product_id),
  check (kit_id <> product_id)
);
alter table public.catalog_kit_components enable row level security;
revoke all on public.catalog_kit_components from public, anon, authenticated;
grant select, insert, update, delete on public.catalog_kit_components to service_role;

create function public.check_kit_component() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(879652431111);
  if not exists(select 1 from public.products where id = new.kit_id and type = 'fisico') or
     not exists(select 1 from public.products where id = new.product_id and type = 'fisico') or
     exists(select 1 from public.catalog_kit_components where kit_id = new.product_id or product_id = new.kit_id)
  then raise exception 'Kits físicos não podem conter outros kits.'; end if;
  return new;
end;
$$;
create trigger catalog_kit_component_check before insert or update
on public.catalog_kit_components for each row execute function public.check_kit_component();

create function public.reserve_kit_components() returns trigger
language plpgsql set search_path = '' as $$
declare item record;
begin
  -- Só o INSERT inicial da reserva do produto raiz expande seus componentes.
  for item in select product_id, quantity from public.catalog_kit_components
    where kit_id = new.product_id order by product_id
  loop
    update public.products set stock = stock - (item.quantity * new.quantity)
      where id = item.product_id and type = 'fisico' and active and status = 'active'
        and (publish_at is null or publish_at <= now()) and stock >= item.quantity * new.quantity;
    if not found then raise exception using errcode = 'P0001', message = 'insufficient_stock'; end if;
    insert into public.stock_reservations(order_id, product_id, quantity, expires_at)
      values (new.order_id, item.product_id, item.quantity * new.quantity, new.expires_at)
      on conflict (order_id, product_id) do update set quantity =
        public.stock_reservations.quantity + excluded.quantity;
  end loop;
  return new;
end;
$$;
create trigger stock_reservation_expand_kit after insert
on public.stock_reservations for each row execute function public.reserve_kit_components();

create function public.catalog_kit_summary(p_kit uuid)
returns table(title text, quantity int) language sql stable security definer set search_path = '' as $$
  select child.title, item.quantity from public.catalog_kit_components item
  join public.products kit on kit.id = item.kit_id
  join public.products child on child.id = item.product_id
  where kit.id = p_kit and kit.active and kit.status = 'active' and (kit.publish_at is null or kit.publish_at <= now())
    and child.active and child.status = 'active' and (child.publish_at is null or child.publish_at <= now())
  order by child.title, child.id
$$;
revoke execute on function public.catalog_kit_summary(uuid) from public;
grant execute on function public.catalog_kit_summary(uuid) to anon, authenticated;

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
    as i(product_id uuid, slug text, title text, type text, unit_price_cents int, quantity int)
    order by product_id
  loop
    if line.type = 'fisico' then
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
    insert into public.order_items(order_id, product_id, slug, title, type, unit_price_cents, quantity)
      values (order_id, line.product_id, line.slug, line.title, line.type, line.unit_price_cents, line.quantity);
  end loop;
  return order_id;
end;
$$;
