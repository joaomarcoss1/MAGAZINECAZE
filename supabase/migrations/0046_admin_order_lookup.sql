alter table public.orders
  add column lookup_number text generated always as (upper(number)) stored,
  add column lookup_email text generated always as (lower(btrim(customer->>'email'))) stored,
  add column lookup_cpf text generated always as (regexp_replace(customer->>'cpf','[^0-9]','','g')) stored;

create index orders_lookup_number_idx on public.orders(lookup_number);
create index orders_lookup_email_idx on public.orders(lookup_email,created_at desc,id desc);
create index orders_lookup_cpf_idx on public.orders(lookup_cpf,created_at desc,id desc);
