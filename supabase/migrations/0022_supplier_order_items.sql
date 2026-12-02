create table public.supplier_order_items (
  order_item_id bigint primary key references public.order_items on delete cascade,
  order_id uuid not null references public.orders on delete cascade,
  supplier_id uuid not null references public.suppliers,
  supplier_name text not null,
  channel text not null check (channel in ('email','api','spreadsheet')),
  recipient_email text,
  supplier_sku text not null,
  variant_sku text,
  quantity integer not null check (quantity > 0),
  unit_cost_cents integer not null check (unit_cost_cents >= 0),
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','forwarded','shipped','delivered')),
  tracking_code text check (tracking_code ~ '^[A-Za-z0-9-]{5,48}$'),
  available_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  attempts integer not null default 0,
  email_id text
);
create index supplier_order_items_order_idx on public.supplier_order_items (order_id);
create index supplier_order_items_open_idx on public.supplier_order_items (due_at) where status in ('pending','forwarded');

alter table public.supplier_order_items enable row level security;
revoke all on public.supplier_order_items from public, anon, authenticated;
grant select, insert, update on public.supplier_order_items to service_role;

create function public.queue_supplier_items() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    insert into public.supplier_order_items(order_item_id, order_id, supplier_id, supplier_name, channel,
      recipient_email, supplier_sku, variant_sku, quantity, unit_cost_cents, due_at)
    select i.id, new.id, s.id, s.name, s.dispatch_channel, s.order_email, p.supplier_sku, i.variant_sku, i.quantity,
      p.unit_cost_cents, coalesce(new.paid_at, now()) + p.dispatch_days * interval '24 hours'
    from public.order_items i
    join public.product_suppliers p on p.product_id = i.product_id
    join public.suppliers s on s.id = p.supplier_id
    where i.order_id = new.id and i.type = 'fisico'
    on conflict (order_item_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger orders_queue_supplier_items after update of status on public.orders
for each row execute function public.queue_supplier_items();

create function public.claim_supplier_emails() returns setof public.supplier_order_items
language sql set search_path = '' as $$
  update public.supplier_order_items x
  set attempts = x.attempts + 1, available_at = now() + interval '5 minutes',
      first_attempt_at = coalesce(x.first_attempt_at, now())
  from (
    select i.order_item_id from public.supplier_order_items i
    join public.orders o on o.id = i.order_id
    join public.suppliers s on s.id = i.supplier_id
    where i.status = 'pending' and i.channel = 'email' and i.recipient_email = s.order_email
      and s.active and s.dispatch_channel = 'email' and o.status = 'paid'
      and i.available_at <= now() and i.attempts < 8
      and (i.first_attempt_at is null or i.first_attempt_at > now() - interval '23 hours')
    order by i.available_at, i.order_item_id limit 8 for update of i skip locked
  ) claimed
  where x.order_item_id = claimed.order_item_id returning x.*
$$;

create function public.advance_supplier_item(p_item bigint, p_status text, p_tracking text)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.supplier_order_items i
  set status = p_status, tracking_code = coalesce(p_tracking, i.tracking_code)
  from public.orders o
  where i.order_item_id = p_item and o.id = i.order_id and o.status = 'paid' and
    ((i.status = 'pending' and p_status = 'forwarded' and i.available_at <= now() and p_tracking is null)
      or (i.status = 'forwarded' and p_status = 'shipped' and p_tracking ~ '^[A-Za-z0-9-]{5,48}$')
      or (i.status = 'shipped' and p_status = 'delivered' and p_tracking is null));
  return found;
end;
$$;

create or replace function public.mark_order_shipped(p_order uuid, p_tracking text)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_tracking is null or p_tracking !~ '^[A-Za-z0-9-]{5,48}$' then return false; end if;
  update public.orders set shipped_at = now(), tracking_code = p_tracking, fulfillment_status = 'shipped'
    where id = p_order and status = 'paid' and fulfillment_status = 'separating' and shipped_at is null
      and not exists (select 1 from public.supplier_order_items where order_id = p_order and status in ('pending','forwarded'));
  return found;
end;
$$;

revoke execute on function public.claim_supplier_emails(), public.advance_supplier_item(bigint,text,text) from public, anon, authenticated;
grant execute on function public.claim_supplier_emails(), public.advance_supplier_item(bigint,text,text) to service_role;
