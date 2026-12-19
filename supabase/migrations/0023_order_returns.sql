create table public.order_returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  kind text not null check (kind in ('exchange','return')),
  reason text not null check (char_length(btrim(reason)) between 5 and 1200),
  status text not null default 'requested' check (status in ('requested','authorized','received','exchanged')),
  requested_at timestamptz not null default now(),
  return_code text check (return_code ~ '^[A-Za-z0-9-]{5,48}$'),
  received_at timestamptz,
  reverse_started_at timestamptz,
  reverse_label_id uuid unique
);

alter table public.order_returns enable row level security;
revoke all on public.order_returns from public, anon, authenticated;
grant select, insert, update on public.order_returns to service_role;

create function public.request_order_return(p_order uuid, p_user uuid, p_email text, p_kind text, p_reason text)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform 1 from public.orders o where o.id = p_order and o.status = 'paid'
    and (o.user_id = p_user or (o.user_id is null and lower(o.customer->>'email') = lower(p_email)))
    and o.fulfillment_status = 'delivered'
    and exists (select 1 from public.order_items where order_id = o.id and type = 'fisico')
    and exists (select 1 from public.order_events where order_id = o.id and status = 'delivered'
      and (occurred_at at time zone 'America/Sao_Paulo')::date + 7 >= (now() at time zone 'America/Sao_Paulo')::date)
    for update;
  if not found then return false; end if;

  insert into public.order_returns(order_id,kind,reason) values(p_order,p_kind,p_reason)
    on conflict (order_id) do nothing;
  return found;
end;
$$;

create function public.advance_order_return(p_id uuid, p_next text, p_code text)
returns boolean language plpgsql set search_path = '' as $$
declare
  purchase_id uuid;
begin
  update public.order_returns r set status = p_next, return_code = coalesce(p_code, r.return_code),
    received_at = case when p_next = 'received' then now() else r.received_at end
  where r.id = p_id and (
    (r.status = 'requested' and p_next = 'authorized' and p_code ~ '^[A-Za-z0-9-]{5,48}$') or
    (r.status = 'authorized' and p_next = 'received' and p_code is null) or
    (r.status = 'received' and r.kind = 'exchange' and p_next = 'exchanged' and p_code is null))
  returning order_id into purchase_id;
  if not found then return false; end if;
  if p_next = 'received' then perform public.advance_order_fulfillment(purchase_id,'returned'); end if;
  return true;
end;
$$;

revoke execute on function public.request_order_return(uuid,uuid,text,text,text), public.advance_order_return(uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.request_order_return(uuid,uuid,text,text,text), public.advance_order_return(uuid,text,text)
  to service_role;
