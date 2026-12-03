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
