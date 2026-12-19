create table public.customer_checkout_blocks (
  customer_id uuid primary key references public.profiles(id) on delete cascade,
  blocked_by uuid not null,
  blocked_at timestamptz not null default clock_timestamp()
);
alter table public.customer_checkout_blocks enable row level security;
revoke all on public.customer_checkout_blocks from public, anon, authenticated, service_role;
grant select on public.customer_checkout_blocks to authenticated;
create policy admins_read_customer_checkout_blocks on public.customer_checkout_blocks
  for select to authenticated using (public.is_admin());

create function public.set_customer_checkout_block(p_customer uuid, p_blocked boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  confirmed_email text;
  affected integer;
begin
  if not public.is_admin() then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
  if p_blocked is null then raise exception using errcode = '22023', message = 'Situação inválida'; end if;

  select case when u.email_confirmed_at is not null then lower(btrim(u.email)) end into confirmed_email
  from public.profiles p join auth.users u on u.id = p.id where p.id = p_customer and p.role = 'customer'
  for share of p;
  if not found then raise exception using errcode = 'P0045', message = 'Cliente indisponível'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_customer::text, 56));
  if confirmed_email is not null and confirmed_email <> '' then
    perform pg_advisory_xact_lock(hashtextextended(confirmed_email, 57));
  end if;

  if p_blocked then
    insert into public.customer_checkout_blocks(customer_id, blocked_by)
      values(p_customer, auth.uid()) on conflict (customer_id) do nothing;
  else
    delete from public.customer_checkout_blocks where customer_id = p_customer;
  end if;
  get diagnostics affected = row_count;
  if affected = 1 then
    insert into public.audit_log(actor_id, entity, entity_id, operation, changed_fields)
      values(auth.uid(), 'customer_checkout_blocks', p_customer,
        case when p_blocked then 'INSERT' else 'DELETE' end, array['checkout_block']);
  end if;
  return p_blocked;
end;
$$;
revoke execute on function public.set_customer_checkout_block(uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_customer_checkout_block(uuid,boolean) to authenticated;

create function public.guard_customer_checkout_block()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  order_email text := nullif(lower(btrim(new.customer ->> 'email')), '');
begin
  if new.status <> 'pending' then return new; end if;
  if new.user_id is not null then perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 56)); end if;
  if order_email is not null then perform pg_advisory_xact_lock(hashtextextended(order_email, 57)); end if;

  if exists(select 1 from public.customer_checkout_blocks b where b.customer_id = new.user_id)
    or exists (
      select 1 from public.customer_checkout_blocks b join auth.users u on u.id = b.customer_id
      where u.email_confirmed_at is not null and lower(btrim(u.email)) = order_email
    )
  then raise exception using errcode = 'P0044', message = 'checkout_unavailable'; end if;
  return new;
end;
$$;
revoke execute on function public.guard_customer_checkout_block() from public, anon, authenticated, service_role;
create trigger orders_guard_shop_checkout before insert on public.orders
for each row execute function public.guard_customer_checkout_block();
