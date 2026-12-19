alter table public.fiscal_documents
  add column cancel_status text check (cancel_status in ('queued','checking','review','rejected','cancelled')),
  add column cancel_reason text check (char_length(btrim(cancel_reason)) between 15 and 255),
  add column cancel_requested_by uuid references auth.users(id) on delete set null,
  add column cancel_sent_at timestamptz,
  add column cancel_attempts integer not null default 0,
  add column cancel_next_at timestamptz,
  add column cancelled_at timestamptz;

create index fiscal_documents_cancel_pending_idx on public.fiscal_documents(cancel_next_at, id)
  where cancel_status in ('queued','checking');

create function public.queue_fiscal_cancellation(p_document uuid, p_reason text, p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 15 and 255
    or not exists(select 1 from public.profiles where id = p_user and role in ('admin','financeiro'))
  then return false; end if;
  update public.fiscal_documents set cancel_status = 'queued', cancel_reason = btrim(p_reason),
    cancel_requested_by = p_user, cancel_sent_at = null, cancel_attempts = 0, cancel_next_at = now()
  where id = p_document and status = 'authorized' and (cancel_status is null or cancel_status = 'rejected');
  return found;
end;
$$;

create function public.claim_fiscal_cancellations() returns setof public.fiscal_documents
language sql set search_path = '' as $$
  update public.fiscal_documents d set cancel_next_at = now() + interval '5 minutes', cancel_attempts = d.cancel_attempts + 1
  from (
    select x.id from public.fiscal_documents x
    where x.status = 'authorized' and x.cancel_status in ('queued','checking') and x.cancel_next_at <= now()
    order by x.cancel_next_at, x.id limit 2 for update skip locked
  ) lease
  where d.id = lease.id returning d.*
$$;

revoke execute on function public.queue_fiscal_cancellation(uuid,text,uuid), public.claim_fiscal_cancellations()
  from public, anon, authenticated;
grant execute on function public.queue_fiscal_cancellation(uuid,text,uuid), public.claim_fiscal_cancellations()
  to service_role;

drop trigger fiscal_documents_staff_audit on public.fiscal_documents;
create trigger fiscal_documents_staff_audit after insert or update on public.fiscal_documents for each row
execute function public.audit_staff_write('financeiro','financeiro','kind','status','payload','cancel_status','cancel_reason','cancel_requested_by');
