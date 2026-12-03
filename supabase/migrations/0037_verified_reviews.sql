alter table public.products alter column rating set default 0;
update public.products set rating = 0, reviews_count = 0 where rating <> 0 or reviews_count <> 0;

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score integer not null check (score between 1 and 5),
  body text not null check (char_length(btrim(body)) between 5 and 1500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reply text check (char_length(reply) <= 1500),
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index product_reviews_user_idx on public.product_reviews(user_id);
create index product_reviews_public_idx on public.product_reviews(product_id, created_at desc, id) where status = 'approved';

alter table public.product_reviews enable row level security;
revoke all on public.product_reviews from public, anon, authenticated;
grant select (id, product_id, score, body, reply, created_at) on public.product_reviews to anon, authenticated;
grant select, insert, update on public.product_reviews to service_role;
create policy product_reviews_published on public.product_reviews for select to anon, authenticated
  using (status = 'approved' and exists (select 1 from public.products p where p.id = product_reviews.product_id and p.active));

create function public.is_verified_review_buyer(p_user uuid, p_product uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.order_items i
    join public.orders o on o.id = i.order_id
    where i.product_id = p_product and o.status = 'paid'
      and o.id in (select public.privacy_order_ids(p_user))
  )
$$;

create function public.submit_product_review(p_user uuid, p_product uuid, p_score integer, p_body text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_verified_review_buyer(p_user, p_product) then return false; end if;
  insert into public.product_reviews(product_id, user_id, score, body)
  values (p_product, p_user, p_score, btrim(p_body))
  on conflict (product_id, user_id) do nothing;
  return found;
end;
$$;

create function public.recalculate_review_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare product uuid;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'approved' then return null; end if;
    product := old.product_id;
  elsif tg_op = 'INSERT' then
    if new.status <> 'approved' then return null; end if;
    product := new.product_id;
  else
    if old.status = new.status and old.score = new.score then return null; end if;
    if old.status <> 'approved' and new.status <> 'approved' then return null; end if;
    product := new.product_id;
  end if;

  -- Serializa a atualização antes de ler a média com um novo snapshot.
  perform 1 from public.products where id = product for no key update;
  update public.products p set rating = result.rating, reviews_count = result.total
  from (
    select coalesce(round(avg(score),1),0) as rating, count(*)::int as total
    from public.product_reviews where product_id = product and status = 'approved'
  ) result where p.id = product;
  return null;
end;
$$;

create trigger product_reviews_rating after insert or delete or update of status, score on public.product_reviews
for each row execute function public.recalculate_review_rating();

revoke execute on function public.is_verified_review_buyer(uuid,uuid), public.submit_product_review(uuid,uuid,integer,text),
  public.recalculate_review_rating() from public, anon, authenticated;
grant execute on function public.is_verified_review_buyer(uuid,uuid), public.submit_product_review(uuid,uuid,integer,text) to service_role;
