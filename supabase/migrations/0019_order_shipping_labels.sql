create table public.order_shipping_labels (
  order_id uuid primary key references public.orders(id) on delete cascade,
  sandbox boolean not null,
  provider_id uuid unique,
  created_at timestamptz not null default now(),
  tracking_code text,
  generation_requested_at timestamptz
);

alter table public.order_shipping_labels enable row level security;
revoke all on public.order_shipping_labels from public, anon, authenticated;
grant select, insert, update, delete on public.order_shipping_labels to service_role;

create function public.reserve_shipping_label(p_order uuid, p_sandbox boolean)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform 1 from public.orders
    where id = p_order and status = 'paid' and fulfillment_status = 'separating'
      and shipping_address is not null and shipping_service->>'id' ~ '^[0-9]+$'
    for update;
  if not found then return false; end if;

  insert into public.order_shipping_labels (order_id, sandbox) values (p_order, p_sandbox)
    on conflict (order_id) do nothing;
  return found;
end;
$$;

revoke execute on function public.reserve_shipping_label(uuid,boolean) from public, anon, authenticated;
grant execute on function public.reserve_shipping_label(uuid,boolean) to service_role;
