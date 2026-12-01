create table public.order_notifications (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  event text not null check (event in ('created','paid','refunded')),
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts int not null default 0,
  unique (order_id,event)
);
create index order_notification_due_idx on public.order_notifications(available_at,id) where sent_at is null;
alter table public.order_notifications enable row level security;
revoke all on public.order_notifications from public, anon, authenticated;

create function public.queue_order_notification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'pending' and old.payment_data is null and new.payment_data is not null then
    insert into public.order_notifications(order_id,event) values(new.id,'created') on conflict do nothing;
  elsif new.status in ('paid','refunded') and new.status is distinct from old.status then
    insert into public.order_notifications(order_id,event) values(new.id,new.status) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger orders_queue_notification after update of status,payment_data on public.orders
for each row execute function public.queue_order_notification();

create function public.claim_order_notifications()
returns setof public.order_notifications language sql set search_path = '' as $$
  update public.order_notifications q set available_at = now() + interval '5 minutes', attempts = attempts + 1
  from (select id from public.order_notifications where sent_at is null and available_at <= now() and attempts < 12
    order by id limit 12 for update skip locked) batch
  where batch.id = q.id returning q.*
$$;
revoke execute on function public.claim_order_notifications() from public, anon, authenticated;
grant execute on function public.claim_order_notifications() to service_role;
