alter table public.products
  add column merchant_enabled boolean not null default false,
  add column merchant_brand text check (char_length(btrim(merchant_brand)) between 1 and 70),
  add column merchant_condition text not null default 'new' check (merchant_condition in ('new','used','refurbished'));

create index products_merchant_feed_idx on public.products (id)
  where merchant_enabled and active and status = 'active' and type = 'fisico';

create function public.merchant_feed_page(p_after uuid default null)
returns table(id uuid, slug text, title text, description text, image_url text,
  price_cents integer, stock integer, brand text, condition text, gtin text)
language sql stable security definer set search_path = '' as $$
  select p.id,p.slug,p.title,p.description,p.image_url,
    case when now() >= p.promo_starts_at and now() < p.promo_ends_at then p.promo_price_cents else p.price_cents end,
    p.stock,p.merchant_brand,p.merchant_condition,p.gtin
  from public.products p
  where p.merchant_enabled and p.active and p.status = 'active' and p.type = 'fisico'
    and (p.publish_at is null or p.publish_at <= now()) and (p_after is null or p.id > p_after)
    and p.stock is not null and p.merchant_brand is not null and p.image_url is not null
    and not exists(select 1 from public.product_variants v where v.product_id = p.id)
    and not exists(select 1 from public.catalog_kit_components k where k.kit_id = p.id)
  order by p.id limit 250
$$;
revoke execute on function public.merchant_feed_page(uuid) from public, anon, authenticated;
grant execute on function public.merchant_feed_page(uuid) to anon, authenticated;
