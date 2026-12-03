create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  cep text not null check (cep ~ '^[0-9]{8}$'),
  street text not null check (char_length(btrim(street)) between 3 and 120),
  number text not null check (char_length(btrim(number)) between 1 and 30),
  complement text not null default '' check (char_length(complement) <= 80),
  district text not null check (char_length(btrim(district)) between 2 and 80),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  state text not null check (state ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now()
);
create index customer_addresses_owner_idx on public.customer_addresses(user_id, created_at desc);

alter table public.customer_addresses enable row level security;
revoke all on public.customer_addresses from public, anon, authenticated;
grant select, delete on public.customer_addresses to authenticated;
grant insert (label, cep, street, number, complement, district, city, state),
  update (label, cep, street, number, complement, district, city, state) on public.customer_addresses to authenticated;
create policy customer_addresses_owner on public.customer_addresses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
