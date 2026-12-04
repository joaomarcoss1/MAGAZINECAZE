create function public.process_catalog_import_job()
returns table(processed integer, slugs text[]) language plpgsql security definer set search_path = '' as $$
declare
  job uuid;
  actor uuid;
  batch integer[];
begin
  if not pg_try_advisory_xact_lock(873609124627) then return query select 0, array[]::text[]; return; end if;
  select i.id, i.created_by into job, actor from public.catalog_imports i where i.status = 'queued'
    order by i.queued_at, i.id limit 1 for update;
  if not found then return query select 0, array[]::text[]; return; end if;

  select array_agg(r.line) into batch from (
    select item.line from public.catalog_import_rows item
    where item.import_id = job and item.status = 'ready' order by item.line limit 250
  ) r;
  perform set_config('caze.import_actor', coalesce(actor::text,''), true);
  processed := public.process_catalog_import(250);
  perform set_config('caze.import_actor', '', true);

  select coalesce(array_agg(distinct p.slug), array[]::text[]) into slugs
    from public.catalog_import_rows r join public.products p on p.sku = r.sku
    where r.import_id = job and r.line = any(batch) and r.status = 'applied';
  return next;
end;
$$;
revoke execute on function public.process_catalog_import_job() from public, anon, authenticated;
grant execute on function public.process_catalog_import_job() to service_role;

create or replace function public.audit_catalog_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb;
  new_row jsonb;
  actor uuid := auth.uid();
  actor_header text;
  fields text[];
begin
  old_row := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  new_row := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;

  select array_agg(f.field order by f.field) into fields
    from jsonb_object_keys(old_row || new_row) as f(field)
    where f.field not in ('id','created_at','updated_at','search_document','search_vector','sold_count','reviews_count','rating')
      and old_row -> f.field is distinct from new_row -> f.field;
  if tg_op = 'UPDATE' and fields is null then return null; end if;

  if actor is null and auth.role() = 'service_role' then
    actor_header := coalesce(
      nullif(current_setting('caze.import_actor', true), ''),
      nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-caze-audit-actor');
    if actor_header is not null and pg_input_is_valid(actor_header, 'uuid') then
      select p.id into actor from public.profiles p where p.id = actor_header::uuid and p.role in ('admin','conteudo');
    end if;
  end if;

  insert into public.audit_log (actor_id, entity, entity_id, operation, changed_fields)
  values (
    actor, tg_table_name,
    coalesce((new_row ->> 'kit_id')::uuid, (old_row ->> 'kit_id')::uuid,
      (new_row ->> 'product_id')::uuid, (old_row ->> 'product_id')::uuid,
      (new_row ->> 'id')::uuid, (old_row ->> 'id')::uuid),
    tg_op, coalesce(fields, '{}')
  );
  return null;
end;
$$;
