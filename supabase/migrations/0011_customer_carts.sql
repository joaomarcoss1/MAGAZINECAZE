create table public.customer_carts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.customer_carts enable row level security;
revoke all on public.customer_carts from public, anon;
grant select, insert, update on public.customer_carts to authenticated;
create policy customer_cart_owner on public.customer_carts for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
