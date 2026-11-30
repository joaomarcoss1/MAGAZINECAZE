create table public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,40}$'),
  percent_off int check (percent_off between 1 and 90),
  fixed_cents int check (fixed_cents > 0),
  min_subtotal_cents int not null default 0 check (min_subtotal_cents >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  total_limit integer check (total_limit > 0),
  cpf_limit integer check (cpf_limit > 0),
  category_slug text references public.categories(slug),
  product_id uuid references public.products(id),
  check ((percent_off is null) <> (fixed_cents is null)),
  check (ends_at > starts_at)
);
alter table public.coupons enable row level security;
revoke all on public.coupons from public, anon, authenticated;
grant select, insert, update, delete on public.coupons to service_role;

alter table public.orders add column coupon_code text references public.coupons(code);
create index orders_coupon_usage_idx on public.orders(coupon_code, (customer->>'cpf')) where status in ('pending','paid');

create function public.apply_checkout_coupon(p_order uuid, p_code text)
returns void language plpgsql set search_path = '' as $$
declare
  o public.orders;
  c public.coupons;
  eligible bigint;
  minimum bigint;
  discount int;
begin
  select * into o from public.orders where id = p_order for update;
  if o.coupon_code is not null then return; end if;
  select * into c from public.coupons where code = p_code for update;
  if not found or now() not between c.starts_at and c.ends_at or o.subtotal_cents < c.min_subtotal_cents
    then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
  if c.total_limit is not null and (select count(*) from public.orders where coupon_code = p_code and status in ('pending','paid')) >= c.total_limit
    then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
  if c.cpf_limit is not null and (select count(*) from public.orders where coupon_code = p_code and status in ('pending','paid')
      and customer->>'cpf' = o.customer->>'cpf') >= c.cpf_limit
    then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
  select sum(i.quantity::bigint * i.unit_price_cents) filter (where
    (c.product_id is null or c.product_id = i.product_id)
    and (c.category_slug is null or p.category_slug in (select slug from public.catalog_category_scope(c.category_slug)))),
    sum(i.quantity) into eligible, minimum
  from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order;
  discount := least(coalesce(eligible,0), o.subtotal_cents - o.discount_cents - minimum,
    coalesce(c.fixed_cents, round(coalesce(eligible,0) * c.percent_off / 100.0)))::int;
  if discount <= 0 then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
  update public.orders set coupon_code = p_code, total_cents = total_cents - discount, discount_cents = discount_cents + discount where id = p_order;
end;
$$;

create function public.create_checkout_with_coupon(p_order jsonb, p_items jsonb, p_key uuid, p_digest text, p_coupon text)
returns uuid language plpgsql set search_path = '' as $$
declare order_id uuid;
begin
  order_id := public.create_checkout_order(p_order, p_items, p_key, p_digest);
  perform public.apply_checkout_coupon(order_id, p_coupon);
  return order_id;
end;
$$;

revoke execute on function public.apply_checkout_coupon(uuid,text),
  public.create_checkout_with_coupon(jsonb,jsonb,uuid,text,text) from public, anon, authenticated;
grant execute on function public.apply_checkout_coupon(uuid,text),
  public.create_checkout_with_coupon(jsonb,jsonb,uuid,text,text) to service_role;
