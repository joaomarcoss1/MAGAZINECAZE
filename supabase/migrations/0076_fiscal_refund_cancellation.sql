create function public.queue_fiscal_cancellation_in(p_environment text,p_document uuid,p_reason text,p_user uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_environment = 'sandbox' then
    return public.queue_fiscal_cancellation(p_document,p_reason,p_user);
  end if;
  if p_environment is distinct from 'production' or p_reason is null or char_length(btrim(p_reason)) not between 15 and 255
    or not exists(select 1 from public.profiles where id = p_user and role in ('admin','financeiro')) then return false; end if;

  perform 1 from public.orders o join public.fiscal_documents d on d.order_id = o.id
    where d.id = p_document and o.status = 'refunded' for update of o;
  if not found then return false; end if;
  update public.fiscal_documents set cancel_status = 'queued',cancel_reason = btrim(p_reason),
    cancel_requested_by = p_user,cancel_sent_at = null,cancel_attempts = 0,cancel_next_at = now()
  where id = p_document and environment = 'production' and kind = 'nfe' and status = 'authorized'
    and (cancel_status is null or cancel_status = 'rejected');
  return found;
end;
$$;

create function public.claim_fiscal_cancellations_in(p_environment text) returns setof public.fiscal_documents
language sql set search_path = '' as $$
  update public.fiscal_documents d set cancel_next_at = now() + interval '5 minutes',cancel_attempts = d.cancel_attempts + 1
  from (
    select x.id from public.fiscal_documents x
    where x.environment = p_environment and x.status = 'authorized'
      and (p_environment = 'sandbox' or (p_environment = 'production' and x.kind = 'nfe'))
      and x.cancel_status in ('queued','checking') and x.cancel_next_at <= now()
    order by x.cancel_next_at,x.id limit 2 for update skip locked
  ) lease where d.id = lease.id returning d.*
$$;

create or replace function public.claim_fiscal_cancellations() returns setof public.fiscal_documents
language sql set search_path = '' as $$
  select * from public.claim_fiscal_cancellations_in('sandbox')
$$;

revoke execute on function public.queue_fiscal_cancellation_in(text,uuid,text,uuid),public.claim_fiscal_cancellations_in(text)
  from public,anon,authenticated;
grant execute on function public.queue_fiscal_cancellation_in(text,uuid,text,uuid),public.claim_fiscal_cancellations_in(text)
  to service_role;
