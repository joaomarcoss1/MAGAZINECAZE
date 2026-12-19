alter function public.audit_staff_order_write() rename to audit_staff_write;

create or replace function public.audit_staff_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  actor_header text;
  old_row jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  new_row jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  fields text[];
  course_id uuid;
begin
  if auth.role() is distinct from 'service_role' then return null; end if;
  actor_header := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-caze-audit-actor';
  if actor_header is null or not pg_input_is_valid(actor_header, 'uuid') then return null; end if;
  select p.id into actor from public.profiles p
    where p.id = actor_header::uuid and p.role in ('admin', tg_argv[0], tg_argv[1]);
  if actor is null then return null; end if;

  select array_agg(f.field order by f.field) into fields
    from unnest(tg_argv[2:]) as f(field)
    where old_row -> f.field is distinct from new_row -> f.field;
  if fields is null then return null; end if;

  if tg_table_name = 'course_lessons' then
    select m.product_id into course_id from public.course_modules m
      where m.id = coalesce((new_row ->> 'module_id')::uuid, (old_row ->> 'module_id')::uuid);
  end if;
  insert into public.audit_log(actor_id, entity, entity_id, operation, changed_fields)
    values(actor, tg_table_name,
      coalesce(course_id, (new_row ->> 'order_id')::uuid, (old_row ->> 'order_id')::uuid,
        (new_row ->> 'product_id')::uuid, (old_row ->> 'product_id')::uuid,
        (new_row ->> 'id')::uuid, (old_row ->> 'id')::uuid,
        (new_row ->> 'user_id')::uuid, (old_row ->> 'user_id')::uuid), tg_op, fields);
  return null;
end;
$$;

create trigger staff_shipping_rule_audit after insert or update or delete on public.free_shipping_rules for each row
execute function public.audit_staff_write('admin','admin','name','cep_start','cep_end','minimum_cents','enabled');
create trigger staff_suppliers_audit after insert or update or delete on public.suppliers for each row
execute function public.audit_staff_write('admin','admin','name','dispatch_channel','order_email','active');
create trigger staff_product_suppliers_audit after insert or update or delete on public.product_suppliers for each row
execute function public.audit_staff_write('admin','admin','supplier_id','supplier_sku','unit_cost_cents','dispatch_days','target_margin_bps');
create trigger staff_affiliates_audit after insert or update or delete on public.affiliates for each row
execute function public.audit_staff_write('admin','admin','code','active');
create trigger staff_privacy_audit after update on public.privacy_requests for each row
execute function public.audit_staff_write('admin','admin','status','reviewed_by','completed_at');
create trigger staff_course_modules_audit after insert or update or delete on public.course_modules for each row
execute function public.audit_staff_write('conteudo','conteudo','title','position','product_id');
create trigger staff_course_lessons_audit after insert or update or delete on public.course_lessons for each row
execute function public.audit_staff_write('conteudo','conteudo','title','body','video_id','position','published','module_id');
create trigger staff_course_certificate_audit after insert or update or delete on public.course_certificate_settings for each row
execute function public.audit_staff_write('conteudo','conteudo','issuer','workload_hours');
create trigger staff_catalog_imports_audit after insert or update of status on public.catalog_imports for each row
execute function public.audit_staff_write('conteudo','conteudo','status');
