create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor_id uuid,
  entity text not null,
  entity_id uuid not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  changed_fields text[] not null
);

create index audit_log_entity_idx on public.audit_log (entity_id, occurred_at desc, id desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from public, anon, authenticated, service_role;
grant select on public.audit_log to authenticated;
create policy admin_reads_audit_log on public.audit_log for select to authenticated using (public.is_admin());

create function public.audit_catalog_change() returns trigger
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
    actor_header := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-caze-audit-actor';
    if actor_header is not null and pg_input_is_valid(actor_header, 'uuid') then
      select p.id into actor from public.profiles p where p.id = actor_header::uuid and p.role = 'admin';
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
revoke execute on function public.audit_catalog_change() from public, anon, authenticated, service_role;

create trigger products_audit after insert or update or delete on public.products
for each row execute function public.audit_catalog_change();

create trigger product_variants_audit after insert or update or delete on public.product_variants
for each row execute function public.audit_catalog_change();

create trigger product_images_audit after insert or update or delete on public.product_images
for each row execute function public.audit_catalog_change();

create trigger product_attributes_audit after insert or update or delete on public.product_attributes
for each row execute function public.audit_catalog_change();

create trigger catalog_kit_components_audit after insert or update or delete on public.catalog_kit_components
for each row execute function public.audit_catalog_change();
