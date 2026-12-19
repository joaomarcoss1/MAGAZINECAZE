alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'admin', 'conteudo'));

create function public.has_staff_area(p_area text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid()
      and (p.role = 'admin' or (p.role = 'conteudo' and p_area = 'catalogo'))
  );
$$;
revoke execute on function public.has_staff_area(text) from public, anon, authenticated;
grant execute on function public.has_staff_area(text) to authenticated;

create policy content_reads_catalog_audit on public.audit_log for select to authenticated
  using (public.has_staff_area('catalogo')
    and entity in ('products','product_variants','product_images','product_attributes','catalog_kit_components'));

create or replace function public.admin_catalog_matches(p_term text,p_category text,p_type text,p_status text)
returns setof public.products language sql stable security definer set search_path = '' as $$
  select p.* from public.products p
  where public.has_staff_area('catalogo')
    and (p_term is null or p.search_document @@ pg_catalog.websearch_to_tsquery('public.catalog_pt'::regconfig,left(p_term,120))
      or lower(p.sku) = lower(p_term)
      or exists (select 1 from public.product_variants v where v.product_id = p.id and lower(v.sku) = lower(p_term)))
    and (p_category is null or p.category_slug in (select slug from public.catalog_category_scope(p_category)))
    and (p_type is null or p.type = p_type)
    and (p_status is null or p.status = p_status)
$$;

create or replace function public.admin_bulk_edit_products(p_ids uuid[],p_field text,p_value text)
returns table(product_id uuid, product_slug text)
language plpgsql security definer set search_path = '' as $$
declare
  new_price integer;
  selected_count integer;
begin
  if not public.has_staff_area('catalogo') then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 24 or array_position(p_ids,null) is not null then
    raise exception using errcode = '22023', message = 'Seleção inválida';
  end if;
  perform 1 from public.products p where p.id = any(p_ids) order by p.id for update;
  get diagnostics selected_count = row_count;
  if selected_count <> cardinality(p_ids) then raise exception using errcode = 'P0041', message = 'Produtos alterados'; end if;

  case p_field
    when 'price' then
      if p_value is null or not pg_input_is_valid(p_value,'integer') or p_value::integer <= 0 then
        raise exception using errcode = '22023', message = 'Preço inválido';
      end if;
      new_price := p_value::integer;
      if exists (select 1 from public.products p where p.id = any(p_ids) and p.promo_price_cents >= new_price) then
        raise exception using errcode = 'P0042', message = 'O preço base deve superar o preço promocional';
      end if;
      return query update public.products p set price_cents = new_price,
        compare_at_cents = case when p.compare_at_cents > new_price then p.compare_at_cents end
        where p.id = any(p_ids) returning p.id,p.slug;
    when 'status' then
      if p_value is null or p_value not in ('active','draft','archived') then
        raise exception using errcode = '22023', message = 'Situação inválida';
      end if;
      return query update public.products p set status = p_value, active = p_value = 'active'
        where p.id = any(p_ids) returning p.id,p.slug;
    when 'category' then
      if not exists(select 1 from public.categories c where c.slug = p_value) then
        raise exception using errcode = '22023', message = 'Categoria inválida';
      end if;
      return query update public.products p set category_slug = p_value
        where p.id = any(p_ids) returning p.id,p.slug;
    else raise exception using errcode = '22023', message = 'Alteração inválida';
  end case;
end;
$$;

create or replace function public.duplicate_admin_product(p_source uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  source public.products%rowtype;
  copy_id uuid := gen_random_uuid();
  suffix text := left(replace(copy_id::text, '-', ''), 12);
begin
  if not public.has_staff_area('catalogo') then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
  select * into source from public.products where id = p_source for share;
  if not found then raise exception using errcode = 'P0043', message = 'Produto indisponível'; end if;

  insert into public.products (
    id, slug, title, subtitle, description, type, category_slug, price_cents, compare_at_cents,
    rating, cover_theme, cover_icon, highlights, specs, status, active, stock,
    weight_grams, width_mm, height_mm, length_mm, presentation_video_id, faq
  ) values (
    copy_id, source.slug || '-copia-' || suffix, source.title || ' (cópia ' || suffix || ')',
    source.subtitle, source.description, source.type, source.category_slug, source.price_cents, source.compare_at_cents,
    0, source.cover_theme, source.cover_icon, source.highlights, source.specs, 'draft', false,
    case when source.type = 'fisico' then 0 end,
    source.weight_grams, source.width_mm, source.height_mm, source.length_mm, source.presentation_video_id, source.faq
  );

  insert into public.product_attributes (product_id, name, value)
    select copy_id, name, value from public.product_attributes where product_id = p_source;
  insert into public.product_variants (product_id, sku, options, price_cents, weight_grams, width_mm, height_mm, length_mm)
    select copy_id, 'COPIA-' || gen_random_uuid(), options, price_cents, weight_grams, width_mm, height_mm, length_mm
    from public.product_variants where product_id = p_source;

  return copy_id;
end;
$$;

create or replace function public.audit_catalog_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb;
  new_row jsonb;
  actor uuid := auth.uid();
  actor_header text;
  fields text[];
begin
  old_row := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  new_row := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;

  select array_agg(f.field order by f.field) into fields
    from jsonb_object_keys(old_row || new_row) as f(field)
    where f.field not in ('id','created_at','updated_at','search_document','search_vector','sold_count','reviews_count','rating')
      and old_row -> f.field is distinct from new_row -> f.field;
  if tg_op = 'UPDATE' and fields is null then return null; end if;

  if actor is null and auth.role() = 'service_role' then
    actor_header := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-caze-audit-actor';
    if actor_header is not null and pg_input_is_valid(actor_header, 'uuid') then
      select p.id into actor from public.profiles p where p.id = actor_header::uuid and p.role in ('admin','conteudo');
    end if;
  end if;

  insert into public.audit_log (actor_id, entity, entity_id, operation, changed_fields)
  values (
    actor, tg_table_name,
    coalesce((new_row ->> 'kit_id')::uuid, (old_row ->> 'kit_id')::uuid,
      (new_row ->> 'product_id')::uuid, (old_row ->> 'product_id')::uuid,
      (new_row ->> 'id')::uuid, (old_row ->> 'id')::uuid),
    tg_op, coalesce(fields, '{}')
  );
  return null;
end;
$$;
