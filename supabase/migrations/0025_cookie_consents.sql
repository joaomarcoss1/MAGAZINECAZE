create table public.cookie_consents (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  user_id uuid references auth.users on delete set null,
  policy_version text not null,
  analytics boolean not null,
  marketing boolean not null,
  created_at timestamptz not null default now()
);
create index cookie_consents_visitor_idx on public.cookie_consents(visitor_id, id);
create index cookie_consents_user_idx on public.cookie_consents(user_id, id) where user_id is not null;

alter table public.cookie_consents enable row level security;
revoke all on public.cookie_consents from public, anon, authenticated;
grant select, insert on public.cookie_consents to service_role;
grant usage on sequence public.cookie_consents_id_seq to service_role;
