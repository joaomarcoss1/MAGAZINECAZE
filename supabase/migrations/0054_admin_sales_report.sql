create index orders_sales_paid_at_idx on public.orders (paid_at)
  where paid_at is not null and status in ('paid','refunded');
create index orders_sales_created_at_idx on public.orders (created_at);

create function public.admin_sales_report(p_from date, p_to date) returns jsonb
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
    select o.id, o.paid_at, o.status, o.total_cents, o.subtotal_cents, o.discount_cents, o.coupon_code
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
      coalesce(sum(total_cents) filter (where status = 'refunded'), 0) as refunded, coalesce(round(avg(total_cents)), 0) as ticket
    from paid
  ),
  checkout as (
    select count(*) as ordered, count(*) filter (where paid_at is not null) as converted
    from public.orders where created_at >= start_at and created_at < end_at
  ),
  daily as (
    select (paid_at at time zone 'America/Sao_Paulo')::date as day, count(*) as payments, sum(total_cents) as gross,
      coalesce(sum(total_cents) filter (where status = 'refunded'), 0) as refunded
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

revoke execute on function public.admin_sales_report(date,date) from public, anon, authenticated;
grant execute on function public.admin_sales_report(date,date) to authenticated;
