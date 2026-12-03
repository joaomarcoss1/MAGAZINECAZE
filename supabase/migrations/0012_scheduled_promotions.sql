alter table public.products
  add column promo_price_cents integer,
  add column promo_starts_at timestamptz,
  add column promo_ends_at timestamptz,
  add constraint products_promo_valid check (
    (promo_price_cents is null and promo_starts_at is null and promo_ends_at is null)
    or (promo_price_cents is not null and promo_starts_at is not null and promo_ends_at is not null
      and promo_price_cents between 1 and price_cents - 1 and promo_starts_at < promo_ends_at)
  );
grant select (promo_price_cents, promo_starts_at, promo_ends_at) on public.products to anon, authenticated;

create or replace view public.catalog_readable_products with (security_invoker = true) as
  select id, slug, title, subtitle, description, type, category_slug,
    case when now() >= promo_starts_at and now() < promo_ends_at then promo_price_cents else price_cents end as price_cents,
    case when now() >= promo_starts_at and now() < promo_ends_at then greatest(compare_at_cents, price_cents) else compare_at_cents end as compare_at_cents,
    rating, reviews_count, sold_count, badge, cover_theme, cover_icon, image_url, highlights, specs, stock, featured,
    active, created_at, search_document, sku, seo_title, seo_description, status, publish_at,
    gtin, ncm, weight_grams, width_mm, height_mm, length_mm
  from public.products;
