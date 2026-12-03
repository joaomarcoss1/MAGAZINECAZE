create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null,
  product_type text not null check (product_type in ('curso','preparatorio')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  position integer not null check (position between 0 and 9999),
  foreign key (product_id,product_type) references public.products(id,type) on delete cascade
);
create index course_modules_product_idx on public.course_modules(product_id,position,id);

create table public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 20000),
  video_id uuid,
  position integer not null check (position between 0 and 9999),
  published boolean not null default false,
  check (body <> '' or video_id is not null)
);
create index course_lessons_module_idx on public.course_lessons(module_id,position,id);

create table public.course_progress (
  entitlement_id bigint not null references public.entitlements on delete cascade,
  lesson_id uuid not null references public.course_lessons on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (entitlement_id,lesson_id)
);
alter table public.course_modules enable row level security;
alter table public.course_lessons enable row level security;
alter table public.course_progress enable row level security;
revoke all on public.course_modules,public.course_lessons,public.course_progress from public,anon,authenticated;
grant select,insert,update on public.course_modules,public.course_lessons to service_role;
grant select on public.course_progress to service_role;

create function public.course_access(p_user uuid,p_order uuid,p_product uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.id from public.entitlements e join public.orders o on o.id = e.order_id
    join public.order_items i on i.order_id = e.order_id and i.product_id = e.product_id
  where e.order_id = p_order and e.product_id = p_product and o.status = 'paid'
    and i.type in ('curso','preparatorio') and e.order_id in (select public.privacy_order_ids(p_user))
  limit 1
$$;

create function public.complete_course_lesson(p_user uuid,p_order uuid,p_product uuid,p_lesson uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  access_id bigint;
begin
  perform 1 from public.orders where id = p_order and status = 'paid' for update;
  if not found then return false; end if;
  access_id := public.course_access(p_user,p_order,p_product);
  if access_id is null or not exists (
    select 1 from public.course_lessons l join public.course_modules m on m.id = l.module_id
    where l.id = p_lesson and l.published and m.product_id = p_product
  ) then return false; end if;

  insert into public.course_progress(entitlement_id,lesson_id) values(access_id,p_lesson) on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.course_access(uuid,uuid,uuid), public.complete_course_lesson(uuid,uuid,uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.course_access(uuid,uuid,uuid), public.complete_course_lesson(uuid,uuid,uuid,uuid) to service_role;
