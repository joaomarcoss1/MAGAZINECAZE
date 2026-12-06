alter table public.fiscal_documents
  add column environment text not null default 'sandbox' check (environment in ('sandbox','production')),
  drop constraint fiscal_documents_order_id_kind_key,
  add unique(order_id,kind,environment);

create function public.queue_fiscal_document_in(p_environment text,p_order uuid,p_kind text,p_payload jsonb,p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_environment is null or p_environment not in ('sandbox','production')
    or not exists(select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;
  perform 1 from public.orders where id = p_order and status = 'paid' for update;
  if not found then return false; end if;
  insert into public.fiscal_documents(order_id,kind,payload,reviewed_by,environment)
    select order_id,p_kind,p_payload,p_user,p_environment from public.fiscal_cases where order_id = p_order and status = 'paid'
    on conflict(order_id,kind,environment) do update set payload = excluded.payload,reviewed_by = excluded.reviewed_by,
      status = 'queued',next_check_at = now(),attempts = 0
    where public.fiscal_documents.status = 'rejected';
  return found;
end;
$$;

create or replace function public.queue_fiscal_document(p_order uuid,p_kind text,p_payload jsonb,p_user uuid)
returns boolean language sql set search_path = '' as $$
  select public.queue_fiscal_document_in('sandbox',p_order,p_kind,p_payload,p_user)
$$;

create function public.claim_fiscal_documents_in(p_environment text) returns setof public.fiscal_documents
language sql set search_path = '' as $$
  update public.fiscal_documents d set next_check_at = now() + interval '5 minutes',attempts = d.attempts + 1
  from (
    select x.id from public.fiscal_documents x
    where x.environment = p_environment and x.status in ('queued','processing') and x.next_check_at <= now()
    order by x.next_check_at,x.id limit 4 for update skip locked
  ) lease where d.id = lease.id returning d.*
$$;

create or replace function public.claim_fiscal_documents() returns setof public.fiscal_documents
language sql set search_path = '' as $$
  select * from public.claim_fiscal_documents_in('sandbox')
$$;

create or replace function public.queue_fiscal_cancellation(p_document uuid,p_reason text,p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 15 and 255
    or not exists(select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;
  update public.fiscal_documents set cancel_status = 'queued',cancel_reason = btrim(p_reason),
    cancel_requested_by = p_user,cancel_sent_at = null,cancel_attempts = 0,cancel_next_at = now()
  where id = p_document and environment = 'sandbox' and status = 'authorized' and (cancel_status is null or cancel_status = 'rejected');
  return found;
end;
$$;

create or replace function public.claim_fiscal_cancellations() returns setof public.fiscal_documents
language sql set search_path = '' as $$
  update public.fiscal_documents d set cancel_next_at = now() + interval '5 minutes',cancel_attempts = d.cancel_attempts + 1
  from (
    select x.id from public.fiscal_documents x where x.environment = 'sandbox' and x.status = 'authorized'
      and x.cancel_status in ('queued','checking') and x.cancel_next_at <= now()
    order by x.cancel_next_at,x.id limit 2 for update skip locked
  ) lease where d.id = lease.id returning d.*
$$;

revoke execute on function public.queue_fiscal_document_in(text,uuid,text,jsonb,uuid),public.claim_fiscal_documents_in(text) from public,anon,authenticated;
grant execute on function public.queue_fiscal_document_in(text,uuid,text,jsonb,uuid),public.claim_fiscal_documents_in(text) to service_role;
