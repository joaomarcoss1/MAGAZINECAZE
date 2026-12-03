create index profiles_customer_created_idx on public.profiles (created_at desc, id desc) where role = 'customer';

create table public.customer_admin_notes (
  id bigint generated always as identity primary key,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index customer_admin_notes_history_idx on public.customer_admin_notes (customer_id, created_at desc, id desc);
alter table public.customer_admin_notes enable row level security;
revoke all on public.customer_admin_notes from public, anon, authenticated, service_role;
grant select on public.customer_admin_notes to authenticated;
create policy admins_read_customer_notes on public.customer_admin_notes for select to authenticated using (public.is_admin());

create function public.admin_customer_directory(p_offset integer, p_customer uuid default null)
returns table(id uuid, full_name text, email text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, u.email::text, p.created_at
  from public.profiles p join auth.users u on u.id = p.id
  where public.is_admin() and p.role = 'customer' and (p_customer is null or p.id = p_customer)
  order by p.created_at desc, p.id desc offset greatest(0, least(p_offset, 250000)) limit 26
$$;

create function public.admin_customer_orders(p_customer uuid, p_offset integer)
returns table(id uuid, number text, status text, total_cents integer, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.number, o.status, o.total_cents, o.created_at
  from public.orders o
  where public.is_admin() and exists(select 1 from public.profiles p where p.id = p_customer and p.role = 'customer')
    and o.id in (select public.privacy_order_ids(p_customer))
  order by o.created_at desc, o.id desc offset greatest(0, least(p_offset, 250000)) limit 26
$$;

create function public.add_admin_customer_note(p_customer uuid, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  note_id bigint;
begin
  if not public.is_admin() then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'Nota inválida';
  end if;
  perform 1 from public.profiles where id = p_customer and role = 'customer' for share;
  if not found then raise exception using errcode = 'P0045', message = 'Cliente indisponível'; end if;
  insert into public.customer_admin_notes(customer_id, author_id, body)
    values(p_customer, auth.uid(), btrim(p_body)) returning id into note_id;
  insert into public.audit_log(actor_id, entity, entity_id, operation, changed_fields)
    values(auth.uid(), 'customer_admin_notes', p_customer, 'INSERT', array['note']);
  return note_id;
end;
$$;

revoke execute on function public.admin_customer_directory(integer,uuid), public.admin_customer_orders(uuid,integer),
  public.add_admin_customer_note(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_customer_directory(integer,uuid), public.admin_customer_orders(uuid,integer),
  public.add_admin_customer_note(uuid,text) to authenticated;
