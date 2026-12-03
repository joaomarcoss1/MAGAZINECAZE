create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  contact_email text,
  status text not null default 'requested' check (status in ('requested','processing','completed')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users on delete set null,
  completed_at timestamptz,
  unique (user_id)
);

alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from public, anon, authenticated;
grant select, insert, update on public.privacy_requests to service_role;

create function public.privacy_order_ids(p_user uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select o.id from auth.users u join public.orders o on
    o.user_id = u.id or (o.user_id is null and u.email_confirmed_at is not null and u.confirmation_sent_at is not null
      and lower(o.customer->>'email') = lower(u.email))
  where u.id = p_user
$$;

create function public.export_privacy_data(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as materialized (select public.privacy_order_ids(p_user) as id)
  select jsonb_build_object(
    'profile', (select jsonb_build_object('name',p.full_name,'cpf',p.cpf,'phone',p.phone,'createdAt',u.created_at,'email',u.email)
      from auth.users u left join public.profiles p on p.id = u.id where u.id = p_user),
    'orders', coalesce((select jsonb_agg(jsonb_build_object(
      'number',o.number,'status',o.status,'createdAt',o.created_at,'paidAt',o.paid_at,'totalCents',o.total_cents,
      'items',(select jsonb_agg(jsonb_build_object('title',i.title,'quantity',i.quantity,'unitPriceCents',i.unit_price_cents) order by i.id)
        from public.order_items i where i.order_id = o.id),
      'customer',o.customer,'address',o.shipping_address,'paymentMethod',o.payment_method,'trackingCode',o.tracking_code
    ) order by o.created_at) from public.orders o join mine m on m.id = o.id), '[]'::jsonb),
    'cart', (select items from public.customer_carts where user_id = p_user),
    'consents', coalesce((select jsonb_agg(jsonb_build_object('version',policy_version,'analytics',analytics,
      'marketing',marketing,'date',created_at) order by id) from public.cookie_consents where user_id = p_user), '[]'::jsonb),
    'returns', coalesce((select jsonb_agg(jsonb_build_object('protocol',r.id,'kind',r.kind,'reason',r.reason,
      'status',r.status,'date',r.requested_at) order by r.requested_at) from public.order_returns r join mine m on m.id = r.order_id), '[]'::jsonb),
    'deletion', (select jsonb_build_object('protocol',id,'status',status,'date',created_at) from public.privacy_requests where user_id = p_user)
  )
$$;

create function public.guard_privacy_checkout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := new.user_id;
begin
  if owner_id is null then
    select u.id into owner_id from auth.users u where u.email_confirmed_at is not null and u.confirmation_sent_at is not null
      and lower(u.email) = lower(new.customer->>'email') limit 1;
  end if;
  if owner_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 26));
  if exists(select 1 from public.privacy_requests where user_id = owner_id and status = 'processing') then
    raise exception using errcode = 'P0002', message = 'privacy_processing';
  end if;
  return new;
end;
$$;
create trigger orders_guard_privacy_checkout before insert on public.orders
for each row execute function public.guard_privacy_checkout();

create function public.prepare_privacy_deletion(p_request uuid, p_reviewer uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ticket public.privacy_requests;
  owned uuid[];
begin
  if not exists (select 1 from public.profiles where id = p_reviewer and role = 'admin') then return 'denied'; end if;
  select * into ticket from public.privacy_requests where id = p_request for update;
  if not found then return 'denied'; end if;
  if ticket.status = 'completed' or (ticket.status = 'processing' and ticket.user_id is null) then return 'done'; end if;
  if ticket.user_id is null or not exists (select 1 from public.profiles where id = ticket.user_id and role = 'customer') then return 'denied'; end if;
  if ticket.status = 'processing' then return 'ready'; end if;

  perform pg_advisory_xact_lock(hashtextextended(ticket.user_id::text, 26));
  owned := array(select public.privacy_order_ids(ticket.user_id));
  perform 1 from public.orders where id = any(owned) order by id for update;
  if exists (select 1 from public.orders o where o.id = any(owned) and (
      o.status = 'pending' or (o.status = 'paid' and coalesce(o.fulfillment_status,'paid') not in ('delivered','returned')
        and exists(select 1 from public.order_items i where i.order_id = o.id and i.type = 'fisico'))))
    or exists (select 1 from public.order_returns r join public.orders o on o.id = r.order_id
      where o.id = any(owned) and o.status = 'paid' and r.status <> 'exchanged') then
    return 'open_orders';
  end if;

  update public.privacy_requests set status = 'processing', reviewed_by = p_reviewer where id = p_request;
  delete from public.customer_carts where user_id = ticket.user_id;
  delete from public.entitlements where user_id = ticket.user_id or order_id = any(owned);
  delete from public.download_logs where user_id = ticket.user_id or order_item_id in
    (select id from public.order_items where order_id = any(owned));
  delete from public.cookie_consents where user_id = ticket.user_id;
  delete from public.order_notifications where order_id = any(owned) and sent_at is null;
  delete from public.order_shipping_labels where order_id = any(owned);
  update public.supplier_order_items set tracking_code = null where order_id = any(owned);
  update public.order_returns set reason = 'Dados minimizados', return_code = null, reverse_label_id = null where order_id = any(owned);
  update public.orders set user_id = null, customer = jsonb_build_object('name','Cliente anonimizado','email','','cpf','','phone',''),
    shipping_address = null, payment_data = null, tracking_code = null, checkout_key = null, checkout_digest = null where id = any(owned);
  return 'ready';
end;
$$;

revoke execute on function public.privacy_order_ids(uuid), public.export_privacy_data(uuid),
  public.prepare_privacy_deletion(uuid,uuid) from public, anon, authenticated;
grant execute on function public.export_privacy_data(uuid), public.prepare_privacy_deletion(uuid,uuid) to service_role;
