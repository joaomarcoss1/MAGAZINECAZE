# Fila de notificações de pagamento

A migração `0063_payment_webhook_jobs.sql` cria uma fila por ID de pagamento. A rota do Mercado Pago valida a assinatura e só retorna HTTP 201 depois de persistir a entrada. O worker lê a situação atual no Mercado Pago e reaproveita a sincronização idempotente de pedidos.

1. Aplique as migrações e programe `GET /api/cron/processar-pagamentos` com o cabeçalho `Authorization: Bearer <CRON_SECRET>` no ambiente de staging.
2. Confira a execução com credenciais de teste e um evento do Mercado Pago.
3. Defina `MERCADOPAGO_WEBHOOK_QUEUE_ENABLED=1` no ambiente validado. Ajuste a frequência com base no volume e na idade do item mais antigo.

O worker processa lotes de até 12 pagamentos e tenta novamente após falhas. Uma notificação recebida durante a execução mantém uma nova revisão pendente. Entradas com dez tentativas sem conclusão ficam em `failed`. Um novo evento do provedor reabre o item. A fila guarda apenas o identificador do pagamento e os metadados do processamento.

Para voltar à sincronização direta, ajuste `MERCADOPAGO_WEBHOOK_QUEUE_ENABLED=0` e mantenha o worker disponível para drenar os itens já recebidos. A reconciliação de pedidos continua ativa durante as duas modalidades.

As métricas são `payment.webhook.enqueue_ms`, `payment.webhook.sync_ms`, `payment.webhook.batch_size`, `payment.webhook.batch_failures` e `payment.webhook.batch_ms`. A saída de sincronização tem o ID do pagamento e, quando disponível, o ID do pedido. [Métricas personalizadas na Vercel](https://vercel.com/docs/observability/custom-metrics)

## Importação de catálogo

Aplique a migração `0064_catalog_import_worker.sql` e programe `GET /api/cron/importar-catalogo` com `CRON_SECRET`. Cada execução processa até 250 linhas de um lote confirmado, registra quem solicitou a importação e invalida o cache dos produtos aplicados. A operação atualiza `catalog.import.batch_ms` e `catalog.import.rows_processed`. [Revalidação de cache no Next.js](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)
