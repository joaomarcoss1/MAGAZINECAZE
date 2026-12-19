create materialized view public.product_purchase_pairs as
with paid_items as materialized (
  select distinct i.order_id, i.product_id
  from public.orders o join public.order_items i on i.order_id = o.id
  where o.status = 'paid' and o.paid_at > now() - interval '365 days'
), pairs as (
  select a.product_id as first, b.product_id as second, count(*) as purchases
  from paid_items a join paid_items b on b.order_id = a.order_id and a.product_id < b.product_id
  group by a.product_id, b.product_id
)
select item.product_id, item.recommended_id, p.purchases
from pairs p
cross join lateral (values (p.first,p.second),(p.second,p.first)) as item(product_id,recommended_id);

create unique index product_purchase_pairs_id_idx on public.product_purchase_pairs(product_id,recommended_id);
create index product_purchase_pairs_rank_idx on public.product_purchase_pairs(product_id,purchases desc,recommended_id);
revoke all on public.product_purchase_pairs from public, anon, authenticated;

create function public.product_recommendations(p_product uuid)
returns table(product_id uuid) language sql stable security definer set search_path = '' as $$
  select r.recommended_id from public.product_purchase_pairs r
  join public.products p on p.id = r.product_id
  join public.products candidate on candidate.id = r.recommended_id
  where r.product_id = p_product
    and p.active and p.status = 'active' and (p.publish_at is null or p.publish_at <= now())
    and candidate.active and candidate.status = 'active' and (candidate.publish_at is null or candidate.publish_at <= now())
  order by r.purchases desc, r.recommended_id
  limit 4
$$;

create function public.refresh_product_recommendations() returns void
language plpgsql security definer set search_path = '' as $$
begin
  refresh materialized view concurrently public.product_purchase_pairs;
end;
$$;

revoke execute on function public.product_recommendations(uuid), public.refresh_product_recommendations() from public, anon, authenticated;
grant execute on function public.product_recommendations(uuid) to anon, authenticated, service_role;
grant execute on function public.refresh_product_recommendations() to service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('magazinecaze-recomendacoes-diarias', '20 6 * * *', 'select public.refresh_product_recommendations()');
