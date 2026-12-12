alter table public.orders
  add column checkout_key uuid unique,
  add column checkout_digest text,
  add column reserved_until timestamptz,
  add column payment_claim_until timestamptz,
  add column reconciled_at timestamptz;
create index orders_reconcile_pending_idx on public.orders (reconciled_at asc nulls first, created_at) where status = 'pending';

create table public.stock_reservations (
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity int not null check (quantity > 0),
  expires_at timestamptz not null,
  state text not null default 'held' check (state in ('held', 'consumed', 'released')),
  primary key (order_id, product_id)
);
alter table public.stock_reservations enable row level security;
revoke all on public.stock_reservations from public, anon, authenticated;

create function public.create_checkout_order(p_order jsonb, p_items jsonb, p_key uuid, p_digest text)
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
        values (order_id, line.product_id, line.quantity, deadline);
    end if;
    insert into public.order_items(order_id, product_id, slug, title, type, unit_price_cents, quantity)
      values (order_id, line.product_id, line.slug, line.title, line.type, line.unit_price_cents, line.quantity);
  end loop;
  return order_id;
end;
$$;

create function public.claim_checkout_payment(p_order uuid)
returns boolean language sql set search_path = '' as $$
  with claimed as (
    update public.orders set payment_claim_until = now() + interval '2 minutes'
    where id = p_order and status = 'pending' and payment_id is null
      and (payment_claim_until is null or payment_claim_until <= now())
      and (reserved_until is null or reserved_until > now())
    returning id
  )
  select exists(select 1 from claimed)
$$;

create or replace function public.mark_order_paid(p_order uuid, p_payment text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  update public.orders set status = 'paid', paid_at = now(), payment_id = coalesce(p_payment, payment_id)
    where id = p_order and status = 'pending' returning * into o;
  if not found then return false; end if;
  insert into public.entitlements(user_id,email,product_id,order_id)
    select o.user_id,o.customer->>'email',i.product_id,o.id from public.order_items i
    where i.order_id = o.id and i.type <> 'fisico' on conflict do nothing;
  update public.products p set sold_count = p.sold_count + totals.qty,
    stock = case when p.stock is not null and o.checkout_key is null then greatest(p.stock - totals.qty, 0) else p.stock end
  from (select product_id,sum(quantity)::int as qty from public.order_items where order_id = o.id group by product_id) totals
  where p.id = totals.product_id;
  update public.stock_reservations set state = 'consumed' where order_id = o.id and state = 'held';
  return true;
end;
$$;

create function public.close_checkout_order(p_order uuid, p_status text, p_payment text default null)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_status not in ('cancelled','expired','refunded') then return false; end if;
  update public.orders set status = p_status
    where id = p_order
      and (status = 'pending' or (p_status = 'refunded' and status = 'paid' and payment_id = p_payment))
      and (p_status <> 'expired' or p_payment is not null
        or (payment_claim_until is null and payment_id is null and reserved_until <= now()));
  if not found then return false; end if;
  update public.products p set stock = p.stock + r.quantity
    from public.stock_reservations r where r.order_id = p_order and r.product_id = p.id and r.state = 'held';
  update public.stock_reservations set state = 'released' where order_id = p_order and state = 'held';
  if p_status = 'refunded' then delete from public.entitlements where order_id = p_order; end if;
  return true;
end;
$$;

revoke execute on function public.create_checkout_order(jsonb,jsonb,uuid,text),
  public.claim_checkout_payment(uuid), public.close_checkout_order(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_checkout_order(jsonb,jsonb,uuid,text),
  public.claim_checkout_payment(uuid), public.close_checkout_order(uuid,text,text), public.mark_order_paid(uuid,text) to service_role;
