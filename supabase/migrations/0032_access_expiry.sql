alter table public.products add column access_days integer check (access_days between 1 and 3650),
  add constraint products_access_digital_only check (type <> 'fisico' or access_days is null);
grant select(access_days) on public.products to anon,authenticated;
alter table public.order_items add column access_days integer check (access_days between 1 and 3650);
alter table public.entitlements add column expires_at timestamptz;
create index entitlements_expiry_idx on public.entitlements(expires_at) where expires_at is not null;

create function public.snapshot_access_days() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.type <> 'fisico' then
    select access_days into new.access_days from public.products where id = new.product_id;
  end if;
  return new;
end;
$$;
create trigger order_items_snapshot_access_days before insert on public.order_items
for each row execute function public.snapshot_access_days();



create or replace view public.catalog_readable_products with (security_invoker = true) as
  select id, slug, title, subtitle, description, type, category_slug,
    case when now() >= promo_starts_at and now() < promo_ends_at then promo_price_cents else price_cents end as price_cents,
    case when now() >= promo_starts_at and now() < promo_ends_at then greatest(compare_at_cents, price_cents) else compare_at_cents end as compare_at_cents,
    rating, reviews_count, sold_count, badge, cover_theme, cover_icon, image_url, highlights, specs, stock, featured,
    active, created_at, search_document, sku, seo_title, seo_description, status, publish_at,
    gtin, ncm, weight_grams, width_mm, height_mm, length_mm, access_days
  from public.products;

create or replace function public.mark_order_paid(p_order uuid, p_payment text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  update public.orders set status = 'paid', paid_at = now(), payment_id = coalesce(p_payment, payment_id)
    where id = p_order and status = 'pending' returning * into o;
  if not found then return false; end if;
  insert into public.entitlements(user_id,email,product_id,order_id,expires_at)
    select o.user_id,o.customer->>'email',i.product_id,o.id,o.paid_at + i.access_days * interval '24 hours' from public.order_items i
    where i.order_id = o.id and i.type <> 'fisico' on conflict do nothing;
  update public.products p set sold_count = p.sold_count + totals.qty,
    stock = case when p.stock is not null and o.checkout_key is null then greatest(p.stock - totals.qty, 0) else p.stock end
  from (select product_id,sum(quantity)::int as qty from public.order_items where order_id = o.id group by product_id) totals
  where p.id = totals.product_id;
  update public.stock_reservations set state = 'consumed' where order_id = o.id and state = 'held';
  return true;
end;
$$;

create or replace function public.course_access(p_user uuid,p_order uuid,p_product uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.id from public.entitlements e join public.orders o on o.id = e.order_id
    join public.order_items i on i.order_id = e.order_id and i.product_id = e.product_id
  where e.order_id = p_order and e.product_id = p_product and o.status = 'paid'
    and (e.expires_at is null or e.expires_at > now()) and i.type in ('curso','preparatorio') and e.order_id in (select public.privacy_order_ids(p_user))
  limit 1
$$;

create or replace function public.record_digital_delivery(p_order uuid, p_product uuid, p_user uuid, p_ip inet)
returns text language plpgsql security definer set search_path = '' as $$
declare
  item_id bigint;
begin
  select i.id into item_id
  from public.orders o
  join public.order_items i on i.order_id = o.id
  join public.entitlements e on e.order_id = o.id and e.product_id = i.product_id
  join auth.users u on u.id = p_user
  where o.id = p_order and i.product_id = p_product and i.type <> 'fisico'
    and o.status = 'paid' and (e.expires_at is null or e.expires_at > now())
    and (o.user_id = u.id or (o.user_id is null and u.email_confirmed_at is not null and u.confirmation_sent_at is not null
      and lower(u.email) = lower(e.email)))
  order by i.id
  limit 1
  for update of o, i;

  if not found then return 'denied'; end if;
  if (select count(*) from public.download_logs where order_item_id = item_id) >= 10 then
    return 'limit';
  end if;

  insert into public.download_logs (order_item_id, user_id, ip) values (item_id, p_user, p_ip);
  return 'allowed';
end $$;

create function public.customer_access_periods(p_user uuid)
returns table(order_id uuid,product_id uuid,expires_at timestamptz,expired boolean)
language sql stable security definer set search_path = '' as $$
  select e.order_id,e.product_id,e.expires_at,coalesce(e.expires_at <= now(),false) from public.entitlements e
    join public.orders o on o.id = e.order_id
  where o.status = 'paid' and e.order_id in (select public.privacy_order_ids(p_user))
$$;

alter table public.order_notifications drop constraint order_notifications_event_check;
alter table public.order_notifications add constraint order_notifications_event_check
  check (event in ('created','paid','refunded','shipped','delivered','undelivered','paused','suspended',
    'shipment_cancelled','whatsapp_pix','whatsapp_shipped') or event ~ '^fiscal_[0-9a-f]{32}$' or event ~ '^access_[0-9]+$');

create function public.queue_access_expiry_notices() returns void
language sql set search_path = '' as $$
  insert into public.order_notifications(order_id,event)
    select e.order_id,'access_' || e.id::text from public.entitlements e join public.orders o on o.id = e.order_id
    where e.expires_at > now() and e.expires_at <= now() + interval '7 days'
      and o.status = 'paid' and coalesce(o.customer->>'email','') <> ''
      and not exists(select 1 from public.order_notifications n where n.order_id = e.order_id and n.event = 'access_' || e.id::text)
    order by e.expires_at limit 50 on conflict do nothing
$$;

revoke execute on function public.customer_access_periods(uuid),public.queue_access_expiry_notices() from public,anon,authenticated;
grant execute on function public.customer_access_periods(uuid),public.queue_access_expiry_notices() to service_role;
