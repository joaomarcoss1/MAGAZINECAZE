alter table public.operational_job_health
  drop constraint operational_job_health_job_check,
  add constraint operational_job_health_job_check
    check (job in ('payments','reconcile','notifications','fiscal','suppliers','imports','ga4','meta'));

create function public.operational_status_with_conversions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  snapshot jsonb := public.operational_status();
  conversion_queues jsonb;
  measured timestamptz := now();
begin
  with providers(name) as (values ('ga4'), ('meta')),
  summarized as (
    select p.name,
      count(*) filter (where c.state = 'pending' and c.available_at <= measured and c.send_started_at is null) as ready,
      min(c.available_at) filter (where c.state = 'pending' and c.available_at <= measured and c.send_started_at is null) as oldest,
      count(*) filter (where c.state = 'failed'
        or (c.state = 'pending' and c.available_at <= measured and c.send_started_at is not null)) as attention
    from providers p
    left join public.checkout_conversion_events c on c.provider = p.name and c.state in ('pending','failed')
    group by p.name
  )
  select jsonb_agg(jsonb_build_object('name',q.name,'ready',q.ready,'attention',q.attention,
    'oldest_seconds',case when q.oldest is not null then greatest(0,floor(extract(epoch from measured - q.oldest))) end)
    order by q.name)
  into conversion_queues
  from summarized q;
  return jsonb_set(snapshot, '{queues}', snapshot->'queues' || conversion_queues);
end;
$$;

revoke execute on function public.operational_status_with_conversions() from public,anon,authenticated,service_role;
grant execute on function public.operational_status_with_conversions() to authenticated,service_role;
