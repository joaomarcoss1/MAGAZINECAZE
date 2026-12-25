-- Lista "avise-me quando as compras abrirem": guarda só o e-mail, a origem e a data.
create table public.launch_waitlist (
  email text primary key check (email = lower(email) and length(email) between 5 and 254 and email like '%_@_%._%'),
  user_id uuid references auth.users(id) on delete set null,
  source text not null check (source in ('carrinho', 'checkout', 'produto')),
  created_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table public.launch_waitlist enable row level security;
revoke all on public.launch_waitlist from public, anon, authenticated;

-- Inscrição idempotente: repetir o e-mail não duplica nem revela se ele já estava na lista.
create function public.join_launch_waitlist(p_email text, p_source text)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.launch_waitlist (email, user_id, source)
  values (lower(trim(p_email)), auth.uid(), p_source)
  on conflict (email) do update set user_id = coalesce(public.launch_waitlist.user_id, excluded.user_id)
$$;

create function public.admin_launch_waitlist(p_offset integer)
returns table(email text, source text, created_at timestamptz, notified_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select w.email, w.source, w.created_at, w.notified_at, count(*) over ()
  from public.launch_waitlist w
  where public.is_admin()
  order by w.created_at desc, w.email offset greatest(0, least(p_offset, 250000)) limit 51
$$;

create function public.remove_launch_waitlist(p_email text)
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.launch_waitlist where public.is_admin() and email = lower(trim(p_email))
$$;

revoke execute on function public.join_launch_waitlist(text,text), public.admin_launch_waitlist(integer),
  public.remove_launch_waitlist(text) from public, anon, authenticated;
grant execute on function public.join_launch_waitlist(text,text) to anon, authenticated;
grant execute on function public.admin_launch_waitlist(integer), public.remove_launch_waitlist(text) to authenticated;
