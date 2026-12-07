# Operação e filas

Aplique a migração `0065_operational_status.sql`. Administradores consultam **Operação** no painel da loja. A página mostra itens disponíveis para processamento, tempo de espera do mais antigo, itens que exigem revisão e pedidos pagos entre 24 horas e 30 dias sem uma nota publicada no portal do cliente.

Agende `GET /api/cron/sondar-operacao` com `Authorization: Bearer <CRON_SECRET>` no ambiente que centraliza os processos. Essa rota consulta o banco e emite `ops.snapshot_ms`, `ops.queue.ready`, `ops.queue.oldest_seconds`, `ops.queue.attention` e `ops.orders.no_published_invoice`.

A idade da fila usa o instante em que cada item ficou disponível ou atrasado. O alerta de nota auxilia a revisão da equipe fiscal. Configure os limiares no monitoramento depois de medir o volume habitual de staging. [Métricas personalizadas na Vercel](https://vercel.com/docs/observability/custom-metrics)

## Checkout e reconciliação

`payment.checkout_ms` agrupa as respostas por etapa, método e resultado. Para taxas de erro, conte as amostras com resultado `error` e compare com o total da mesma etapa, excluindo `paused` e `invitation_required`. Esses dois resultados identificam pausas e restrições por convite aplicadas pela operação. Use as amostras aceitas para observar a latência habitual. Os registros estruturados de checkout e reconciliação incluem o ID do pedido quando ele já existe, sem dados do comprador.

`payment.reconcile.checked` e `payment.reconcile.failures` mostram o volume e os erros do job de reconciliação. Cruze esses sinais com a idade da fila e os logs da operação antes de reenviar eventos. [Métricas personalizadas na Vercel](https://vercel.com/docs/observability/custom-metrics)

## Cache de CEP e frete

As variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` também habilitam cache compartilhado para consultas de CEP e cotações. Endereços encontrados são armazenados por 24 horas. Cotações expiram em cinco minutos, com separação por ambiente, credencial, origem e composição do pacote. O checkout continua consultando a regra de frete grátis no banco.

Se o Redis estiver indisponível, o sistema usa a origem. A métrica `shipping.cache_ms` separa o tipo de consulta e o resultado do cache. [API REST do Upstash](https://upstash.com/docs/redis/features/restapi)

## Métricas de navegação

Habilite Web Analytics e Speed Insights no projeto da Vercel e use `NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED=1` e `NEXT_PUBLIC_VERCEL_SPEED_INSIGHTS_ENABLED=1` para incluir os scripts na análise. A loja só inicia os scripts após consentimento para métricas. Os filtros permanecem ativos após a revogação e limitam os eventos à home, às listagens, às categorias e aos produtos públicos. A URL enviada pelos filtros contém somente a origem e o caminho da página. [Web Analytics da Vercel](https://vercel.com/docs/analytics) · [Speed Insights da Vercel](https://vercel.com/docs/speed-insights)

## Monitoramento de erros

`SENTRY_DSN` habilita erros da aplicação no servidor. `NEXT_PUBLIC_SENTRY_DSN` habilita o diagnóstico no navegador após consentimento para métricas. A filtragem conserva a pilha técnica e retira cabeçalhos, corpos, dados do comprador, variáveis da pilha e mensagens livres.

Defina `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` e `SENTRY_PROJECT` em builds confiáveis para enviar source maps ao projeto. O token de publicação fica somente no ambiente de build. Valide os source maps com uma exceção de teste em staging e confira a ausência de informações de compradores no evento recebido. [Configuração do Sentry para Next.js](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/)

## Últimas execuções dos processos

A migração `0066_job_health.sql` registra a última execução e o último sucesso dos processos. O painel também mostra falhas consecutivas e o código HTTP. O estado “Sem execução registrada” indica que o job ainda não apresentou resultado ao banco. Confira o agendamento e a configuração quando o processo já deveria estar ativo.

A métrica `ops.job.run_ms` separa o processo e o resultado. Use a idade das filas junto com a última execução para distinguir atraso de processamento de falhas intermitentes.

## Filas de conversão

Com `0074_conversion_job_health.sql`, o painel e a sondagem operacional incluem os envios de compras ao GA4 e à Meta. Compare as pendências disponíveis, a espera e os itens em revisão com a última execução de cada cron. Um envio da Meta sem confirmação entra em revisão após vencer a reserva e pode ser conferido no Gerenciador de Eventos pelo identificador de conversão.

As métricas existentes `analytics.ga4.purchases` e `analytics.meta.purchases` registram contagens por resultado. A saúde dos crons usa `ops.job.run_ms` com `job=ga4` ou `job=meta`. A sondagem inclui as duas filas nas métricas `ops.queue.ready`, `ops.queue.oldest_seconds` e `ops.queue.attention`.

## Fila fiscal por ambiente

A migração 0078_operational_fiscal_environments.sql mostra as filas fiscais de produção e homologação separadamente no painel. Cada linha conta emissões e cancelamentos disponíveis, o tempo de espera do item mais antigo e documentos que exigem revisão. A sondagem também conserva o total com queue=fiscal para os alertas existentes. Para alertas operacionais de produção, use queue=fiscal_production. A fila de homologação tem o valor queue=fiscal_sandbox.
