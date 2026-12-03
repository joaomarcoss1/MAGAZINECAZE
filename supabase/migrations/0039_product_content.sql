alter table public.products
  add column presentation_video_id text check (presentation_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  add column faq jsonb not null default '[]'::jsonb check (
    case when jsonb_typeof(faq) = 'array' then jsonb_array_length(faq) <= 12
      and not jsonb_path_exists(faq, '$[*] ? (@.type() != "object" || !(exists (@.question)) || !(exists (@.answer)) || @.question.type() != "string" || @.answer.type() != "string")')
      else false end
  );
grant select (presentation_video_id, faq) on public.products to anon, authenticated;

create or replace view public.catalog_readable_products with (security_invoker = true) as
  select id, slug, title, subtitle, description, type, category_slug,
    case when now() >= promo_starts_at and now() < promo_ends_at then promo_price_cents else price_cents end as price_cents,
    case when now() >= promo_starts_at and now() < promo_ends_at then greatest(compare_at_cents, price_cents) else compare_at_cents end as compare_at_cents,
    rating, reviews_count, sold_count, badge, cover_theme, cover_icon, image_url, highlights, specs, stock, featured,
    active, created_at, search_document, sku, seo_title, seo_description, status, publish_at,
    gtin, ncm, weight_grams, width_mm, height_mm, length_mm, access_days, presentation_video_id, faq
  from public.products;
