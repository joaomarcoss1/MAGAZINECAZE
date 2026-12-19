create function public.operational_status_with_fiscal_environments() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  snapshot jsonb := public.operational_status_with_conversions();
  fiscal_queues jsonb;
  measured timestamptz := now();
begin
  with environments(environment,name) as (
    values ('production','fiscal_production'), ('sandbox','fiscal_sandbox')
  ), pending as (
    select environment,next_check_at as due from public.fiscal_documents
      where status in ('queued','processing') and next_check_at <= measured
    union all
    select environment,cancel_next_at from public.fiscal_documents
      where status = 'authorized' and cancel_status in ('queued','checking') and cancel_next_at <= measured
  ), available as (
    select environment,count(*) as ready,min(due) as oldest from pending group by environment
  ), review as (
    select environment,count(*) as attention from public.fiscal_documents
      where status in ('rejected','review') or cancel_status in ('rejected','review') group by environment
  )
  select jsonb_agg(jsonb_build_object(
    'name',e.name,'ready',coalesce(a.ready,0),'attention',coalesce(r.attention,0),
    'oldest_seconds',case when a.oldest is not null then greatest(0,floor(extract(epoch from measured - a.oldest))) end
  ) order by e.name)
  into fiscal_queues
  from environments e left join available a using(environment) left join review r using(environment);

  return jsonb_set(snapshot, '{queues}', snapshot->'queues' || fiscal_queues);
end;
$$;

revoke execute on function public.operational_status_with_fiscal_environments() from public,anon,authenticated,service_role;
grant execute on function public.operational_status_with_fiscal_environments() to authenticated,service_role;
