alter table public.products add column renewal_percent integer check (renewal_percent between 1 and 90),
  add constraint products_renewal_requires_expiry check (renewal_percent is null or access_days is not null);

alter table public.coupons add column renewal_only boolean not null default false,
  add column enabled boolean not null default true,
  add constraint coupons_renewal_product check (not renewal_only or (product_id is not null and percent_off is not null));
create unique index coupons_renewal_product_idx on public.coupons(product_id) where renewal_only;

create function public.sync_renewal_coupon() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.renewal_percent is null then
    update public.coupons set enabled = false where renewal_only and product_id = new.id and enabled;
  else
    insert into public.coupons(code, percent_off, product_id, ends_at, renewal_only)
    values ('RENOVA_' || upper(left(replace(gen_random_uuid()::text, '-', ''), 16)),
      new.renewal_percent, new.id, 'infinity', true)
    on conflict (product_id) where renewal_only do update set percent_off = excluded.percent_off, enabled = true;
  end if;
  return new;
end;
$$;

create trigger products_sync_renewal_coupon after insert or update of renewal_percent on public.products
for each row execute function public.sync_renewal_coupon();

create function public.customer_renewal_offers(p_user uuid)
returns table(product_id uuid, code text, percent_off integer)
language sql stable security definer set search_path = '' as $$
  select c.product_id, c.code, c.percent_off
  from public.coupons c
  join (
    select a.product_id from public.customer_access_periods(p_user) a
    group by a.product_id having bool_and(a.expired)
  ) eligible on eligible.product_id = c.product_id
  join public.products p on p.id = c.product_id
  where c.renewal_only and c.enabled and p.active
$$;

revoke execute on function public.customer_renewal_offers(uuid), public.sync_renewal_coupon() from public, anon, authenticated;
grant execute on function public.customer_renewal_offers(uuid) to service_role;

create or replace function public.apply_checkout_coupon(p_order uuid, p_code text)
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
  if not found or not c.enabled or now() not between c.starts_at and c.ends_at or o.subtotal_cents < c.min_subtotal_cents
    then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
  if c.renewal_only and (
    not exists (select 1 from public.customer_renewal_offers(o.user_id) as offer where offer.code = c.code)
    or exists (
      select 1 from public.orders other
      where other.user_id = o.user_id and other.coupon_code = c.code and other.status = 'pending'
    )
  ) then raise exception using errcode = 'P0003', message = 'invalid_coupon'; end if;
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
