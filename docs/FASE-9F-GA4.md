# Fase 9F · Compras no GA4

A loja coloca uma compra na fila após o pagamento ser aprovado, se havia consentimento para métricas no checkout. Antes de enviar, o servidor confere novamente o consentimento e o status do pedido. Uma mudança de preferência descarta o evento pendente. A mensagem contém um identificador pseudônimo, uma referência exclusiva de conversão, os itens, o valor líquido e o frete. O Google usa a referência no campo `transaction_id` para conciliar possíveis reenvios. [Referência de comércio eletrônico e deduplicação](https://support.google.com/analytics/answer/12313109)

## Homologação

1. Aplique a migração `0070_ga4_purchase_events.sql` e use um fluxo da Web do GA4 separado para homologação.
2. Configure `GA4_MEASUREMENT_ID`, `GA4_API_SECRET` e `GA4_CLIENT_ID_SECRET`. Gere um segredo aleatório com pelo menos 32 caracteres para o identificador. Mantenha-o estável entre execuções para os reenvios usarem o mesmo identificador.
3. Programe `GET /api/cron/enviar-ga4` com `Authorization: Bearer <CRON_SECRET>` a cada cinco minutos. Cada execução recebe até dez compras. Ajuste a frequência conforme a fila.
4. Habilite `GA4_PURCHASE_ENABLED=1` apenas no ambiente de teste e pague um pedido de homologação com consentimento. Confirme o registro do pedido e o valor no GA4. Faça também um pedido sem consentimento e outro com revogação antes do envio. A resposta 2xx confirma recebimento HTTP. Confira os eventos nos relatórios do Google. [Referência do Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference)

Em caso de falha de rede, o job tenta novamente com o mesmo identificador de transação. Uma resposta HTTP fora de 2xx encerra o processamento daquele evento. As métricas do cron registram duração e contagens sem dados de pedidos.

## Eventos do funil

Com `GA4_FUNNEL_ENABLED=1`, o servidor também envia `view_item`, `add_to_cart` e `begin_checkout` após conferir o consentimento e os itens no catálogo. Esses eventos usam o mesmo identificador pseudônimo das compras e são enviados em segundo plano, sem reenvio em caso de falha. O painel interno continua recebendo as contagens do funil nos dois modos.

Confira os eventos de e-commerce no fluxo de homologação. O envio exclusivo pelo Measurement Protocol oferece relatórios parciais no GA4, especialmente para informações de sessão e aquisição. [Visão geral do Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4)
