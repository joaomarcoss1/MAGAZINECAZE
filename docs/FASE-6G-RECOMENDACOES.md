# Recomendações do catálogo

A migração `0040_product_recommendations.sql` calcula, por par de produtos, quantos pedidos pagos dos últimos 365 dias contêm ambos. Cada pedido conta uma vez por par, mesmo com várias unidades ou variações. O catálogo mostra até quatro produtos publicados na ordem de frequência. Quando não há compras em comum, exibe produtos relacionados por categoria e catálogo.

O Supabase Cron atualiza a view materializada todos os dias às 06h20 UTC. Confira o job `magazinecaze-recomendacoes-diarias` em **Supabase → Integrations → Cron** após aplicar a migração. Em validação, um operador com acesso SQL pode atualizar o snapshot com `select public.refresh_product_recommendations();`. O catálogo usa o cache de cinco minutos para a leitura.

[Supabase Cron](https://supabase.com/docs/guides/cron)
