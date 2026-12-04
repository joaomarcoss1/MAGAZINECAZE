alter table public.orders add column refunded_cents integer not null default 0
  check (refunded_cents >= 0 and refunded_cents <= total_cents);

create function public.sync_checkout_refund(p_order uuid, p_payment text, p_amount integer, p_full boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
begin
  if nullif(p_payment, '') is null or p_full is null then return false; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status not in ('pending','paid','refunded')
    or (o.status in ('paid','refunded') and o.payment_id is distinct from p_payment)
    or (o.payment_method = 'pix' and o.payment_id is not null and o.payment_id <> p_payment)
  then return false; end if;

  if p_full then
    if o.status <> 'refunded' and not public.close_checkout_order(o.id,'refunded',p_payment) then return false; end if;
    update public.orders set refunded_cents = o.total_cents, payment_id = p_payment
      where id = o.id and (refunded_cents <> o.total_cents or payment_id is distinct from p_payment);
    return true;
  end if;
  if p_amount is null or p_amount < 1 or p_amount >= o.total_cents then return false; end if;
  if o.status = 'refunded' then return true; end if;
  if o.status = 'pending' and not public.mark_order_paid(o.id,p_payment) then return false; end if;
  update public.orders set refunded_cents = p_amount where id = o.id and refunded_cents < p_amount;
  return true;
end;
$$;
revoke execute on function public.sync_checkout_refund(uuid,text,integer,boolean) from public, anon, authenticated;
grant execute on function public.sync_checkout_refund(uuid,text,integer,boolean) to service_role;

create or replace function public.admin_sales_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  start_at timestamptz;
  end_at timestamptz;
  report jsonb;
begin
  if not public.has_staff_area('fiscal') then
    raise exception using errcode = '42501', message = 'Acesso negado';
  end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) then
    raise exception using errcode = '22023', message = 'Período inválido';
  end if;
  if p_to < p_from or p_to - p_from > 365 then
    raise exception using errcode = '22023', message = 'Período inválido';
  end if;
  start_at := p_from::timestamp at time zone 'America/Sao_Paulo';
  end_at := (p_to + 1)::timestamp at time zone 'America/Sao_Paulo';

  with paid as materialized (
    select o.id, o.paid_at, o.status, o.total_cents, o.subtotal_cents, o.discount_cents, o.coupon_code, o.refunded_cents
    from public.orders o
    where o.paid_at >= start_at and o.paid_at < end_at and o.status in ('paid','refunded')
  ),
  lines as materialized (
    select p.status, i.product_id, i.title, c.name as category, i.quantity,
      i.unit_price_cents::numeric * i.quantity
        * (1 - coalesce(least(p.discount_cents, p.subtotal_cents)::numeric / nullif(p.subtotal_cents, 0), 0)) as revenue,
      s.unit_cost_cents::numeric * s.quantity as cost
    from paid p join public.order_items i on i.order_id = p.id
    join public.products product on product.id = i.product_id
    join public.categories c on c.slug = product.category_slug
    left join public.supplier_order_items s on s.order_item_id = i.id
  ),
  totals as (
    select count(*) as payments, coalesce(sum(total_cents), 0) as gross,
      coalesce(sum(total_cents) filter (where status = 'refunded'), 0) as refunded,
      coalesce(sum(refunded_cents) filter (where status = 'paid'), 0) as partial_refunded, coalesce(round(avg(total_cents)), 0) as ticket
    from paid
  ),
  checkout as (
    select count(*) as ordered, count(*) filter (where paid_at is not null) as converted
    from public.orders where created_at >= start_at and created_at < end_at
  ),
  daily as (
    select (paid_at at time zone 'America/Sao_Paulo')::date as day, count(*) as payments, sum(total_cents) as gross,
      coalesce(sum(total_cents) filter (where status = 'refunded'), 0) as refunded,
      coalesce(sum(refunded_cents) filter (where status = 'paid'), 0) as partial_refunded
    from paid group by 1
  ),
  categories as (
    select category, round(sum(revenue)) as revenue
    from lines where status = 'paid' group by category
  ),
  products as (
    select product_id, max(title) as title, sum(quantity) as units, round(sum(revenue)) as revenue,
      sum(quantity) filter (where cost is not null) as units_with_cost,
      round(sum(revenue - cost) filter (where cost is not null)) as known_margin
    from lines where status = 'paid' group by product_id order by revenue desc, product_id limit 50
  ),
  coupons as (
    select coupon_code as code, count(*) as payments, sum(discount_cents) as discounts
    from paid where coupon_code is not null and status = 'paid' group by coupon_code
  )
  select jsonb_build_object(
    'totals', (select to_jsonb(totals) from totals),
    'checkout', (select to_jsonb(checkout) from checkout),
    'daily', coalesce((select jsonb_agg(daily order by day) from daily), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(categories order by revenue desc, category) from categories), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(products order by revenue desc, product_id) from products), '[]'::jsonb),
    'coupons', coalesce((select jsonb_agg(coupons order by payments desc, code) from coupons), '[]'::jsonb)
  ) into report;
  return report;
end;
$$;
