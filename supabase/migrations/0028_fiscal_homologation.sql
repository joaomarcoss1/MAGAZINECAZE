create table public.fiscal_cases (
  order_id uuid primary key references public.orders on delete cascade,
  status text not null check (status in ('paid','refund_review')),
  created_at timestamptz not null default now(),
  refunded_at timestamptz
);

create table public.fiscal_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.fiscal_cases(order_id) on delete cascade,
  kind text not null check (kind in ('nfe','nfse','nfsen')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536),
  reviewed_by uuid references auth.users on delete set null,
  status text not null default 'queued' check (status in ('queued','processing','authorized','rejected','review','blocked','cancelled')),
  provider_number text,
  attempts int not null default 0,
  next_check_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(order_id,kind)
);
create index fiscal_documents_pending_idx on public.fiscal_documents (next_check_at) where status in ('queued','processing');

alter table public.fiscal_cases enable row level security;
alter table public.fiscal_documents enable row level security;
revoke all on public.fiscal_cases, public.fiscal_documents from public, anon, authenticated;
grant select, insert, update on public.fiscal_cases, public.fiscal_documents to service_role;

create function public.queue_fiscal_case() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    insert into public.fiscal_cases(order_id,status) values(new.id,'paid') on conflict (order_id) do nothing;
  elsif new.status = 'refunded' and old.status is distinct from 'refunded' then
    insert into public.fiscal_cases(order_id,status,refunded_at) values(new.id,'refund_review',now())
      on conflict (order_id) do update set status = excluded.status, refunded_at = excluded.refunded_at;
  end if;
  return new;
end;
$$;
create trigger orders_queue_fiscal_case after update of status on public.orders
for each row execute function public.queue_fiscal_case();

create function public.queue_fiscal_document(p_order uuid, p_kind text, p_payload jsonb, p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user and role = 'admin') then return false; end if;
  perform 1 from public.orders where id = p_order and status = 'paid' for update;
  if not found then return false; end if;

  insert into public.fiscal_documents(order_id, kind, payload, reviewed_by)
    select order_id,p_kind,p_payload,p_user from public.fiscal_cases where order_id = p_order and status = 'paid'
    on conflict(order_id,kind) do update set payload = excluded.payload, reviewed_by = excluded.reviewed_by,
      status = 'queued', next_check_at = now(), attempts = 0
    where public.fiscal_documents.status = 'rejected';
  return found;
end;
$$;

create function public.claim_fiscal_documents() returns setof public.fiscal_documents
language sql set search_path = '' as $$
  update public.fiscal_documents d set next_check_at = now() + interval '5 minutes', attempts = d.attempts + 1
    from (
      select x.id from public.fiscal_documents x
      where x.status in ('queued','processing') and x.next_check_at <= now()
      order by x.next_check_at, x.id limit 4 for update skip locked
    ) lease
  where d.id = lease.id returning d.*
$$;

revoke execute on function public.queue_fiscal_document(uuid,text,jsonb,uuid), public.claim_fiscal_documents() from public, anon, authenticated;
grant execute on function public.queue_fiscal_document(uuid,text,jsonb,uuid), public.claim_fiscal_documents() to service_role;
