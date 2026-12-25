-- Rotinas frequentes pelo Supabase (pg_cron + pg_net), sem depender do plano da Vercel,
-- que no Hobby só permite rotinas diárias. Execute no SQL Editor do projeto da loja.
--
-- Antes, uma única vez (troque os valores; o segredo é o mesmo CRON_SECRET da Vercel):
--   create extension if not exists pg_cron;
--   create extension if not exists pg_net;
--   select vault.create_secret('https://seu-dominio.com.br', 'site_url');
--   select vault.create_secret('<mesmo valor de CRON_SECRET>', 'cron_secret');

create or replace function public.call_cron_route(p_path text)
returns bigint language sql volatile security definer set search_path = '' as $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'site_url') || p_path,
    headers := jsonb_build_object('Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 25000
  )
$$;
revoke execute on function public.call_cron_route(text) from public, anon, authenticated;

-- Pagamentos e pedidos: a cada 5 minutos (só fazem efeito com o Mercado Pago ativo).
select cron.schedule('mc-processar-pagamentos', '*/5 * * * *', $$select public.call_cron_route('/api/cron/processar-pagamentos')$$);
select cron.schedule('mc-notificar-pedidos', '1-59/5 * * * *', $$select public.call_cron_route('/api/cron/notificar-pedidos')$$);
select cron.schedule('mc-reconciliar-pedidos', '*/15 * * * *', $$select public.call_cron_route('/api/cron/reconciliar-pedidos')$$);
select cron.schedule('mc-processar-fiscal', '3-59/10 * * * *', $$select public.call_cron_route('/api/cron/processar-fiscal')$$);
-- Medição e saúde da operação: a cada hora.
select cron.schedule('mc-enviar-ga4', '11 * * * *', $$select public.call_cron_route('/api/cron/enviar-ga4')$$);
select cron.schedule('mc-enviar-meta', '21 * * * *', $$select public.call_cron_route('/api/cron/enviar-meta')$$);
select cron.schedule('mc-sondar-operacao', '31 * * * *', $$select public.call_cron_route('/api/cron/sondar-operacao')$$);

-- Conferir: select jobname, schedule, active from cron.job where jobname like 'mc-%';
-- Respostas: select status_code, created from net._http_response order by created desc limit 20;
-- Desligar uma rotina: select cron.unschedule('mc-enviar-meta');
