create index products_admin_sku_idx on public.products(lower(sku)) where sku is not null;
create index product_variants_admin_sku_idx on public.product_variants(lower(sku));

create function public.admin_catalog_matches(p_term text,p_category text,p_type text,p_status text)
returns setof public.products language sql stable security definer set search_path = '' as $$
  select p.* from public.products p
  where public.is_admin()
    and (p_term is null or p.search_document @@ pg_catalog.websearch_to_tsquery('public.catalog_pt'::regconfig,left(p_term,120))
      or lower(p.sku) = lower(p_term)
      or exists (select 1 from public.product_variants v where v.product_id = p.id and lower(v.sku) = lower(p_term)))
    and (p_category is null or p.category_slug in (select slug from public.catalog_category_scope(p_category)))
    and (p_type is null or p.type = p_type)
    and (p_status is null or p.status = p_status)
$$;

revoke execute on function public.admin_catalog_matches(text,text,text,text) from public, anon, authenticated;
grant execute on function public.admin_catalog_matches(text,text,text,text) to authenticated;
