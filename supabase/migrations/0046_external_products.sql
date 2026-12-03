-- Produtos de lojas parceiras (afiliados): o cliente compra na loja externa.
alter table public.products
  add column external_url text,
  add column external_store text check (external_store in ('amazon', 'mercadolivre', 'shopee', 'magalu', 'kabum'));

comment on column public.products.external_url is 'Link de afiliado/parceiro. Quando preenchido, o produto não entra no checkout próprio.';

-- Produtos de parceiros não têm preço próprio (o preço é o da loja parceira).
alter table public.products drop constraint if exists products_price_cents_check;
alter table public.products add constraint products_price_cents_check
  check (price_cents > 0 or (external_url is not null and price_cents >= 0));

insert into public.categories (slug, name, description, icon, theme, position)
values ('livros', 'Livros e Estudo', 'Livros físicos e materiais de estudo das melhores lojas do Brasil.', 'library', 'atlantico', 6)
on conflict (slug) do nothing;

-- A vitrine lê pela view pública e por colunas liberadas: inclui os campos de parceiro.
grant select (external_url, external_store) on public.products to anon, authenticated;

create or replace view public.catalog_readable_products with (security_invoker = true) as
  select id, slug, title, subtitle, description, type, category_slug,
    case when now() >= promo_starts_at and now() < promo_ends_at then promo_price_cents else price_cents end as price_cents,
    case when now() >= promo_starts_at and now() < promo_ends_at then greatest(compare_at_cents, price_cents) else compare_at_cents end as compare_at_cents,
    rating, reviews_count, sold_count, badge, cover_theme, cover_icon, image_url, highlights, specs, stock, featured,
    active, created_at, search_document, sku, seo_title, seo_description, status, publish_at,
    gtin, ncm, weight_grams, width_mm, height_mm, length_mm, access_days, presentation_video_id, faq,
    external_url, external_store
  from public.products;
