# Operação e filas

Aplique a migração `0065_operational_status.sql`. Administradores consultam **Operação** no painel da loja. A página mostra itens disponíveis para processamento, tempo de espera do mais antigo, itens que exigem revisão e pedidos pagos entre 24 horas e 30 dias sem uma nota publicada no portal do cliente.

Agende `GET /api/cron/sondar-operacao` com `Authorization: Bearer <CRON_SECRET>` no ambiente que centraliza os processos. Essa rota consulta o banco e emite `ops.snapshot_ms`, `ops.queue.ready`, `ops.queue.oldest_seconds`, `ops.queue.attention` e `ops.orders.no_published_invoice`.

A idade da fila usa o instante em que cada item ficou disponível ou atrasado. O alerta de nota auxilia a revisão da equipe fiscal. Configure os limiares no monitoramento depois de medir o volume habitual de staging. [Métricas personalizadas na Vercel](https://vercel.com/docs/observability/custom-metrics)
