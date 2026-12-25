-- Marketplace, primeira fase: vendedores, moderação de produtos e loja pública.
-- Pedido dividido e repasse dependem do meio de pagamento (Mercado Pago split) e ficam para depois.

create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  store_name text not null check (char_length(btrim(store_name)) between 2 and 60),
  document_type text not null check (document_type in ('cpf', 'cnpj')),
  document text not null check (
    (document_type = 'cpf' and document ~ '^[0-9]{11}$') or (document_type = 'cnpj' and document ~ '^[0-9]{14}$')),
  legal_name text not null check (char_length(btrim(legal_name)) between 3 and 120),
  contact_email text not null check (char_length(contact_email) between 5 and 254 and contact_email like '%_@_%._%'),
  phone text not null check (phone ~ '^[0-9]{10,11}$'),
  city text not null check (char_length(btrim(city)) between 2 and 80),
  state text not null check (state ~ '^[A-Z]{2}$'),
  about text not null default '' check (char_length(about) <= 600),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado', 'suspenso')),
  review_note text check (char_length(review_note) <= 500),
  commission_bps integer not null default 1200 check (commission_bps between 0 and 5000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);
create unique index sellers_document_unique on public.sellers (document);
create index sellers_status_idx on public.sellers (status, created_at desc);
alter table public.sellers enable row level security;
revoke all on public.sellers from public, anon, authenticated;

create trigger sellers_audit after insert or update or delete on public.sellers
for each row execute function public.audit_catalog_change();

alter table public.products
  add column seller_id uuid references public.sellers(id) on delete restrict,
  add column review_status text check (review_status in ('pendente', 'aprovado', 'recusado')),
  add column review_note text check (char_length(review_note) <= 500),
  add constraint products_seller_review check ((seller_id is null) = (review_status is null));
create index products_seller_idx on public.products (seller_id, created_at desc) where seller_id is not null;
create index products_review_pending_idx on public.products (created_at) where review_status = 'pendente';

-- Trava: produto de vendedor só fica visível depois de aprovado pela moderação.
-- Roda antes de products_sync_visibility (ordem alfabética dos gatilhos).
create function public.products_seller_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.seller_id is not null and new.review_status is distinct from 'aprovado' and new.status = 'active' then
    new.status := 'draft';
    new.active := false;
  end if;
  return new;
end
$$;
create trigger products_seller_gate before insert or update on public.products
for each row execute function public.products_seller_gate();

-- ───────────── Vendedor ─────────────

create function public.my_seller()
returns table(id uuid, slug text, store_name text, document_type text, legal_name text, contact_email text,
  phone text, city text, state text, about text, status text, review_note text, commission_bps integer, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug, s.store_name, s.document_type, s.legal_name, s.contact_email, s.phone, s.city, s.state,
    s.about, s.status, s.review_note, s.commission_bps, s.created_at
  from public.sellers s where s.owner_id = auth.uid()
$$;

-- Cadastro ou reenvio após recusa. Devolve o status final.
create function public.apply_as_seller(p_store_name text, p_slug text, p_document_type text, p_document text,
  p_legal_name text, p_contact_email text, p_phone text, p_city text, p_state text, p_about text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  current_status text;
begin
  if uid is null then raise exception 'login_required' using errcode = '28000'; end if;
  select status into current_status from public.sellers where owner_id = uid for update;
  if current_status is null then
    insert into public.sellers (owner_id, slug, store_name, document_type, document, legal_name, contact_email, phone, city, state, about)
    values (uid, p_slug, btrim(p_store_name), p_document_type, p_document, btrim(p_legal_name), lower(btrim(p_contact_email)),
      p_phone, btrim(p_city), upper(p_state), coalesce(btrim(p_about), ''));
    return 'pendente';
  elsif current_status = 'recusado' then
    update public.sellers set slug = p_slug, store_name = btrim(p_store_name), document_type = p_document_type, document = p_document,
      legal_name = btrim(p_legal_name), contact_email = lower(btrim(p_contact_email)), phone = p_phone, city = btrim(p_city),
      state = upper(p_state), about = coalesce(btrim(p_about), ''), status = 'pendente', review_note = null
    where owner_id = uid;
    return 'pendente';
  end if;
  return current_status;
end
$$;

create function public.seller_products_mine()
returns table(id uuid, slug text, title text, subtitle text, description text, type text, category_slug text,
  price_cents integer, compare_at_cents integer, stock integer, image_url text, highlights text[],
  status text, review_status text, review_note text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.slug, p.title, p.subtitle, p.description, p.type, p.category_slug, p.price_cents, p.compare_at_cents,
    p.stock, p.image_url, p.highlights, p.status, p.review_status, p.review_note, p.created_at
  from public.products p join public.sellers s on s.id = p.seller_id
  where s.owner_id = auth.uid()
  order by p.created_at desc limit 500
$$;

-- Cria ou edita um produto do vendedor aprovado. Toda edição volta para a fila de moderação.
create function public.seller_save_product(p_id uuid, p_slug text, p_title text, p_subtitle text, p_description text,
  p_type text, p_category text, p_price_cents integer, p_compare_at_cents integer, p_stock integer,
  p_image_url text, p_highlights text[])
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  seller uuid;
  saved uuid;
begin
  select s.id into seller from public.sellers s where s.owner_id = auth.uid() and s.status = 'aprovado';
  if seller is null then raise exception 'seller_not_approved' using errcode = '42501'; end if;
  if p_type not in ('fisico', 'ebook', 'curso') then raise exception 'invalid_type' using errcode = '22023'; end if;
  if char_length(btrim(p_title)) not between 3 and 120 or char_length(p_description) > 5000
    or char_length(p_subtitle) > 160 or coalesce(array_length(p_highlights, 1), 0) > 8
    or p_price_cents not between 100 and 10000000
    or (p_compare_at_cents is not null and p_compare_at_cents <= p_price_cents) then
    raise exception 'invalid_product' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.products (slug, title, subtitle, description, type, category_slug, price_cents, compare_at_cents,
      stock, image_url, highlights, status, seller_id, review_status, rating, reviews_count)
    values (p_slug, btrim(p_title), btrim(p_subtitle), p_description, p_type, p_category, p_price_cents, p_compare_at_cents,
      p_stock, p_image_url, p_highlights, 'draft', seller, 'pendente', 0, 0)
    returning id into saved;
  else
    update public.products set title = btrim(p_title), subtitle = btrim(p_subtitle), description = p_description, type = p_type,
      category_slug = p_category, price_cents = p_price_cents, compare_at_cents = p_compare_at_cents, stock = p_stock,
      image_url = coalesce(p_image_url, image_url), highlights = p_highlights, status = 'draft', review_status = 'pendente', review_note = null
    where id = p_id and seller_id = seller
    returning id into saved;
    if saved is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  return saved;
end
$$;

create function public.seller_archive_product(p_id uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.products p set status = 'archived'
  from public.sellers s
  where p.id = p_id and p.seller_id = s.id and s.owner_id = auth.uid()
$$;

-- ───────────── Moderação ─────────────

create function public.admin_sellers(p_status text, p_offset integer)
returns table(id uuid, slug text, store_name text, document_type text, document text, legal_name text, contact_email text,
  phone text, city text, state text, about text, status text, review_note text, created_at timestamptz,
  products_total bigint, products_pending bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug, s.store_name, s.document_type, s.document, s.legal_name, s.contact_email, s.phone, s.city, s.state,
    s.about, s.status, s.review_note, s.created_at,
    (select count(*) from public.products p where p.seller_id = s.id),
    (select count(*) from public.products p where p.seller_id = s.id and p.review_status = 'pendente')
  from public.sellers s
  where public.is_admin() and (p_status is null or s.status = p_status)
  order by s.created_at desc, s.id offset greatest(0, least(p_offset, 100000)) limit 26
$$;

create function public.admin_review_seller(p_id uuid, p_decision text, p_note text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('aprovado', 'recusado', 'suspenso') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  update public.sellers set status = p_decision, review_note = nullif(btrim(p_note), ''), reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  -- Vendedor suspenso ou recusado sai do ar por inteiro.
  if p_decision <> 'aprovado' then
    update public.products set status = 'archived' where seller_id = p_id and status <> 'archived';
  end if;
end
$$;

create function public.admin_pending_seller_products(p_offset integer)
returns table(id uuid, slug text, title text, subtitle text, description text, type text, category_slug text,
  price_cents integer, compare_at_cents integer, stock integer, image_url text, highlights text[],
  created_at timestamptz, seller_slug text, seller_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.slug, p.title, p.subtitle, p.description, p.type, p.category_slug, p.price_cents, p.compare_at_cents,
    p.stock, p.image_url, p.highlights, p.created_at, s.slug, s.store_name
  from public.products p join public.sellers s on s.id = p.seller_id
  where public.is_admin() and p.review_status = 'pendente' and p.status <> 'archived'
  order by p.created_at, p.id offset greatest(0, least(p_offset, 100000)) limit 21
$$;

create function public.admin_review_seller_product(p_id uuid, p_decision text, p_note text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('aprovado', 'recusado') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  update public.products p
  set review_status = p_decision, review_note = nullif(btrim(p_note), ''),
    status = case when p_decision = 'aprovado' then 'active' else 'draft' end
  from public.sellers s
  where p.id = p_id and p.seller_id = s.id and p.review_status = 'pendente'
    and (p_decision = 'recusado' or s.status = 'aprovado');
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end
$$;

-- ───────────── Público ─────────────

create function public.public_seller(p_slug text)
returns table(id uuid, slug text, store_name text, about text, city text, state text, created_at timestamptz, products_total bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug, s.store_name, s.about, s.city, s.state, s.created_at,
    (select count(*) from public.products p where p.seller_id = s.id and p.active and p.status = 'active')
  from public.sellers s where s.slug = p_slug and s.status = 'aprovado'
$$;

create function public.public_seller_product_ids(p_slug text, p_limit integer)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.products p join public.sellers s on s.id = p.seller_id
  where s.slug = p_slug and s.status = 'aprovado' and p.active and p.status = 'active'
    and (p.publish_at is null or p.publish_at <= now())
  order by p.sold_count desc, p.created_at desc limit least(greatest(p_limit, 1), 50)
$$;

create function public.product_seller(p_product uuid)
returns table(slug text, store_name text, city text, state text)
language sql stable security definer set search_path = '' as $$
  select s.slug, s.store_name, s.city, s.state from public.products p join public.sellers s on s.id = p.seller_id
  where p.id = p_product and s.status = 'aprovado'
$$;

revoke execute on function public.products_seller_gate() from public, anon, authenticated;
revoke execute on function public.my_seller(), public.apply_as_seller(text,text,text,text,text,text,text,text,text,text),
  public.seller_products_mine(), public.seller_save_product(uuid,text,text,text,text,text,text,integer,integer,integer,text,text[]),
  public.seller_archive_product(uuid), public.admin_sellers(text,integer), public.admin_review_seller(uuid,text,text),
  public.admin_pending_seller_products(integer), public.admin_review_seller_product(uuid,text,text),
  public.public_seller(text), public.public_seller_product_ids(text,integer), public.product_seller(uuid)
  from public, anon, authenticated;
grant execute on function public.my_seller(), public.apply_as_seller(text,text,text,text,text,text,text,text,text,text),
  public.seller_products_mine(), public.seller_save_product(uuid,text,text,text,text,text,text,integer,integer,integer,text,text[]),
  public.seller_archive_product(uuid), public.admin_sellers(text,integer), public.admin_review_seller(uuid,text,text),
  public.admin_pending_seller_products(integer), public.admin_review_seller_product(uuid,text,text)
  to authenticated;
grant execute on function public.public_seller(text), public.public_seller_product_ids(text,integer), public.product_seller(uuid)
  to anon, authenticated;
