create function public.duplicate_admin_product(p_source uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  source public.products%rowtype;
  copy_id uuid := gen_random_uuid();
  suffix text := left(replace(copy_id::text, '-', ''), 12);
begin
  if not public.is_admin() then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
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

revoke execute on function public.duplicate_admin_product(uuid) from public, anon, authenticated;
grant execute on function public.duplicate_admin_product(uuid) to authenticated;
