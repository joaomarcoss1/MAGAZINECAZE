create table public.course_certificate_settings (
  product_id uuid primary key references public.products on delete cascade,
  issuer text not null check (char_length(btrim(issuer)) between 2 and 140),
  workload_hours int not null check (workload_hours between 1 and 2000)
);
create table public.course_certificates (
  id uuid primary key default gen_random_uuid(),
  entitlement_id bigint not null unique references public.entitlements on delete cascade,
  course_title text not null,
  student_name text not null,
  issuer text not null,
  workload_hours int not null,
  issued_at timestamptz not null default now()
);

alter table public.course_certificate_settings enable row level security;
alter table public.course_certificates enable row level security;
revoke all on public.course_certificate_settings,public.course_certificates from public,anon,authenticated;
grant select,insert,update on public.course_certificate_settings to service_role;
grant select on public.course_certificates to service_role;

create function public.issue_course_certificate(p_user uuid,p_order uuid,p_product uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  access_id bigint;
  certificate_id uuid;
begin
  perform 1 from public.orders where id = p_order and status = 'paid' for update;
  if not found then return null; end if;
  access_id := public.course_access(p_user,p_order,p_product);
  if access_id is null then return null; end if;
  select id into certificate_id from public.course_certificates where entitlement_id = access_id;
  if found then return certificate_id; end if;

  insert into public.course_certificates(entitlement_id,course_title,student_name,issuer,workload_hours)
    select access_id, i.title, o.customer->>'name', s.issuer, s.workload_hours
    from public.orders o join public.order_items i on i.order_id = o.id
    join public.course_certificate_settings s on s.product_id = i.product_id
    where o.id = p_order and i.product_id = p_product and nullif(btrim(o.customer->>'name'),'') is not null
      and exists (select 1 from public.course_lessons l join public.course_modules m on m.id = l.module_id
        where m.product_id = p_product and l.published)
      and not exists (select 1 from public.course_lessons l join public.course_modules m on m.id = l.module_id
        where m.product_id = p_product and l.published and not exists (
          select 1 from public.course_progress p where p.entitlement_id = access_id and p.lesson_id = l.id
        ))
    limit 1
    returning id into certificate_id;
  return certificate_id;
end;
$$;

create function public.course_certificate_for_user(p_user uuid,p_certificate uuid)
returns setof public.course_certificates language sql stable security definer set search_path = '' as $$
  select c.* from public.course_certificates c
    join public.entitlements e on e.id = c.entitlement_id join public.orders o on o.id = e.order_id
  where c.id = p_certificate and o.status = 'paid' and o.id in (select public.privacy_order_ids(p_user))
$$;
revoke execute on function public.issue_course_certificate(uuid,uuid,uuid),public.course_certificate_for_user(uuid,uuid) from public,anon,authenticated;
grant execute on function public.issue_course_certificate(uuid,uuid,uuid),public.course_certificate_for_user(uuid,uuid) to service_role;
