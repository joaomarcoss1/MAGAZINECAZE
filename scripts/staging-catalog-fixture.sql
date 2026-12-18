-- Execute somente no projeto isolado de homologação. Os SKUs do fixture são reservados.
insert into public.categories(slug, name) values ('teste-fase1', 'Catálogo de homologação')
on conflict (slug) do nothing;
insert into public.products(sku, slug, title, description, type, category_slug, price_cents, sold_count, status)
select 'STAGING-F1-' || n, 'staging-f1-' || n,
  case when n % 100 = 0 then 'Administração pública ' else 'Material de matemática ' end || n,
  'Produto fictício para teste de catálogo.', 'ebook', 'teste-fase1', 1000 + n, n % 120, 'active'
from generate_series(1, 5000) n
on conflict (sku) do nothing;
