create table public.customer_wishlist (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index customer_wishlist_recent_idx on public.customer_wishlist(user_id, created_at desc, product_id);
create index customer_wishlist_product_idx on public.customer_wishlist(product_id);

alter table public.customer_wishlist enable row level security;
revoke all on public.customer_wishlist from public, anon, authenticated;
grant select, delete on public.customer_wishlist to authenticated;
grant insert (product_id) on public.customer_wishlist to authenticated;

create policy customer_wishlist_read on public.customer_wishlist for select to authenticated
  using (user_id = (select auth.uid()));
create policy customer_wishlist_remove on public.customer_wishlist for delete to authenticated
  using (user_id = (select auth.uid()));
create policy customer_wishlist_add on public.customer_wishlist for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.products p where p.id = customer_wishlist.product_id and p.active)
);

create function public.customer_wishlist_for_export(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('product_id', product_id, 'created_at', created_at) order by created_at desc), '[]'::jsonb)
  from public.customer_wishlist where user_id = p_user
$$;
revoke execute on function public.customer_wishlist_for_export(uuid) from public, anon, authenticated;
grant execute on function public.customer_wishlist_for_export(uuid) to service_role;
