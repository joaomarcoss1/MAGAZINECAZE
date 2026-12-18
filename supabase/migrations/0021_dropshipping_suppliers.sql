create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  dispatch_channel text not null check (dispatch_channel in ('email', 'api', 'spreadsheet')),
  order_email text,
  active boolean not null default true,
  check (dispatch_channel <> 'email' or nullif(btrim(order_email), '') is not null)
);
create unique index suppliers_unique_name on public.suppliers (lower(btrim(name)));

alter table public.products add constraint products_id_type_key unique (id, type);

create table public.product_suppliers (
  product_id uuid primary key,
  product_type text not null default 'fisico' check (product_type = 'fisico'),
  supplier_id uuid not null references public.suppliers(id),
  supplier_sku text not null check (char_length(btrim(supplier_sku)) between 1 and 80),
  unit_cost_cents integer not null check (unit_cost_cents between 0 and 999999999),
  dispatch_days integer not null check (dispatch_days between 0 and 365),
  target_margin_bps integer not null check (target_margin_bps between 0 and 10000),
  constraint product_suppliers_physical_product foreign key (product_id, product_type) references public.products(id, type) on delete cascade
);

create index product_suppliers_supplier_idx on public.product_suppliers(supplier_id);
alter table public.suppliers enable row level security;
alter table public.product_suppliers enable row level security;
revoke all on public.suppliers, public.product_suppliers from public, anon, authenticated;
grant select, insert, update on public.suppliers to service_role;
grant select, insert, update, delete on public.product_suppliers to service_role;
