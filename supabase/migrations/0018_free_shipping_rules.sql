create table public.free_shipping_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  cep_start text not null check (cep_start ~ '^[0-9]{8}$'),
  cep_end text not null check (cep_end ~ '^[0-9]{8}$'),
  minimum_cents integer not null check (minimum_cents between 0 and 999999999),
  enabled boolean not null default true,
  check (cep_start <= cep_end)
);

alter table public.free_shipping_rules enable row level security;
revoke all on public.free_shipping_rules from public, anon, authenticated;
grant select, insert, update on public.free_shipping_rules to service_role;
