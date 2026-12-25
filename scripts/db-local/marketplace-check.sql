-- Simula vendedor, outro usuário e admin; confere a moderação e as travas. Rode depois das migrações.
\set ON_ERROR_STOP 0
grant usage on schema public, auth to anon, authenticated;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a','admin@x.com'),('00000000-0000-0000-0000-00000000000b','vend@x.com'),('00000000-0000-0000-0000-00000000000c','outro@x.com');
insert into public.profiles (id, full_name, role) values ('00000000-0000-0000-0000-00000000000a','Admin','admin') on conflict (id) do update set role='admin';
insert into public.categories (slug, name) values ('concursos','Concursos') on conflict do nothing;
create or replace function as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false), set_config('request.jwt.claim.role','authenticated', false) $$;

set role authenticated;
select as_user('00000000-0000-0000-0000-00000000000b');
select 'apply' t, public.apply_as_seller('Loja do Zé','loja-do-ze','cnpj','11222333000181','Zé Comércio LTDA','ze@loja.com','85999998888','Fortaleza','ce','Livros usados');
-- Esperado: ERROR seller_not_approved.
select 'save before approval' t, public.seller_save_product(null,'apostila-x','Apostila X','','desc','fisico','concursos',4990,null,3,null,'{}');
-- Esperado: ERROR permission denied.
select 'direct table read' t, count(*) from public.sellers;
reset role;

select id as seller_id from public.sellers limit 1 \gset
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000c');
-- Esperado: ERROR forbidden.
select 'other cannot approve' t, public.admin_review_seller(:'seller_id','aprovado',null);
reset role;
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
select 'admin approves' t, public.admin_review_seller(s.id,'aprovado',null) from public.admin_sellers(null,0) s;
reset role;

set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
select 'save' t, public.seller_save_product(null,'apostila-x','Apostila X','','desc','fisico','concursos',4990,null,3,null,'{a,b}') is not null;
select 'mine' t, title, status, review_status from public.seller_products_mine();
reset role;
-- tentativa de burlar: ativar direto
update public.products set status='active' where slug='apostila-x';
select 'after forced activate' t, status, active from public.products where slug='apostila-x';

set role anon; select set_config('request.jwt.claim.sub','',false);
select 'anon sees product?' t, count(*) from public.products where slug='apostila-x';
select 'public seller' t, store_name, state, products_total from public.public_seller('loja-do-ze');
reset role;

set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
select 'pending' t, title, seller_name from public.admin_pending_seller_products(0);
select 'approve product' t, public.admin_review_seller_product(id,'aprovado',null) from public.admin_pending_seller_products(0);
reset role;
set role anon;
select 'anon sees product now' t, count(*) from public.products where slug='apostila-x';
select 'store ids' t, count(*) from public.public_seller_product_ids('loja-do-ze', 10);
select 'product_seller' t, * from public.product_seller((select id from public.products where slug='apostila-x'));
reset role;

set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
select 'edit goes back to review' t, public.seller_save_product((select id from public.seller_products_mine() limit 1),'x','Apostila X 2','','desc','fisico','concursos',3990,4990,3,null,'{}') is not null;
select 'mine after edit' t, title, status, review_status from public.seller_products_mine();
reset role;
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000c');
-- Esperado: ERROR seller_not_approved.
select 'other edits?' t, public.seller_save_product((select id from public.products where slug='apostila-x'),'x','Hack','','d','fisico','concursos',100,null,1,null,'{}');
reset role;
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
select 'suspend' t, public.admin_review_seller(s.id,'suspenso','teste') from public.admin_sellers(null,0) s;
reset role;
select 'after suspend' t, status from public.products where slug='apostila-x';
select 'audit rows' t, entity, operation from public.audit_log where entity='sellers' order by id;
