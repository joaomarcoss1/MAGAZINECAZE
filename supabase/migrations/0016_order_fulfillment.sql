alter table public.orders add column fulfillment_status text
  check (fulfillment_status in ('paid','separating','shipped','delivered','returned'));

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null check (status in ('paid','separating','shipped','delivered','returned')),
  occurred_at timestamptz not null default now()
);
create index order_events_history_idx on public.order_events(order_id, occurred_at, id);
alter table public.order_events enable row level security;
revoke all on public.order_events from public, anon, authenticated;

insert into public.order_events(order_id,status,occurred_at)
select o.id,'paid',coalesce(o.paid_at,o.created_at) from public.orders o
where (o.status = 'paid' or o.paid_at is not null)
  and exists(select 1 from public.order_items i where i.order_id = o.id and i.type = 'fisico');

insert into public.order_events(order_id,status,occurred_at)
select o.id,'shipped',o.shipped_at from public.orders o where o.shipped_at is not null;

update public.orders o set fulfillment_status = case when o.shipped_at is not null then 'shipped' else 'paid' end
where exists(select 1 from public.order_events e where e.order_id = o.id);

create function public.init_order_fulfillment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'paid' and old.status is distinct from new.status and new.fulfillment_status is null
    and exists(select 1 from public.order_items i where i.order_id = new.id and i.type = 'fisico') then
    new.fulfillment_status := 'paid';
  end if;
  return new;
end;
$$;

create function public.log_order_fulfillment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.fulfillment_status is not null and old.fulfillment_status is distinct from new.fulfillment_status then
    insert into public.order_events(order_id,status) values(new.id,new.fulfillment_status);
  end if;
  return new;
end;
$$;
create trigger orders_init_fulfillment before update of status on public.orders
for each row execute function public.init_order_fulfillment();
create trigger orders_log_fulfillment after update on public.orders
for each row execute function public.log_order_fulfillment();

create or replace function public.mark_order_shipped(p_order uuid, p_tracking text)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_tracking is null or p_tracking !~ '^[A-Za-z0-9-]{5,48}$' then return false; end if;
  update public.orders set shipped_at = now(), tracking_code = p_tracking, fulfillment_status = 'shipped'
    where id = p_order and status = 'paid' and fulfillment_status = 'separating' and shipped_at is null;
  return found;
end;
$$;

create function public.advance_order_fulfillment(p_order uuid, p_status text)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.orders set fulfillment_status = p_status where id = p_order and (
    (status = 'paid' and fulfillment_status = 'paid' and p_status = 'separating') or
    (status = 'paid' and fulfillment_status = 'shipped' and p_status = 'delivered') or
    (status in ('paid','refunded') and fulfillment_status = 'delivered' and p_status = 'returned'));
  return found;
end;
$$;

revoke execute on function public.advance_order_fulfillment(uuid,text) from public, anon, authenticated;
grant execute on function public.advance_order_fulfillment(uuid,text) to service_role;
