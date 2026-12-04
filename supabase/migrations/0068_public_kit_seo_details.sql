create function public.catalog_kit_details(p_kit uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with components as (
    select child.title, item.quantity, child.stock, child.active and child.status = 'active' and
      (child.publish_at is null or child.publish_at <= now()) as published
    from public.catalog_kit_components item
    join public.products kit on kit.id = item.kit_id
    join public.products child on child.id = item.product_id
    where kit.id = p_kit and kit.active and kit.status = 'active' and (kit.publish_at is null or kit.publish_at <= now())
  )
  select jsonb_build_object(
    'available', bool_and(published and coalesce(stock >= quantity,false)),
    'items', coalesce(jsonb_agg(jsonb_build_object('title',title,'quantity',quantity) order by title) filter (where published),'[]'::jsonb)
  ) from components
$$;
revoke execute on function public.catalog_kit_details(uuid) from public, anon, authenticated;
grant execute on function public.catalog_kit_details(uuid) to anon, authenticated;
