create function public.catalog_suggestions(term text)
returns table (kind text, slug text, title text)
language sql stable security invoker as $$
  with prepared as (
    select string_agg(quote_literal(word) || ':*', ' & ')::tsquery as query
    from unnest(tsvector_to_array(to_tsvector('public.catalog_pt'::regconfig, left(term, 60)))) as tokens(word)
  )
  (select 'product', p.slug, p.title from public.catalog_readable_products p, prepared
    where p.active and (p.publish_at is null or p.publish_at <= now()) and p.search_document @@ prepared.query
    order by p.sold_count desc, p.id limit 5)
  union all
  (select 'category', c.slug, c.name from public.categories c, prepared
    where to_tsvector('public.catalog_pt'::regconfig, c.name) @@ prepared.query
    order by c.position, c.slug limit 3)
$$;
revoke execute on function public.catalog_suggestions(text) from public;
grant execute on function public.catalog_suggestions(text) to anon, authenticated, service_role;
