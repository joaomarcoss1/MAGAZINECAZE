# Rastreamento automático do Melhor Envio

1. Aplique a migração `0020_carrier_tracking_events.sql`.
2. Gere etiquetas com o mesmo aplicativo do Melhor Envio que receberá os webhooks. Configure o secret desse aplicativo em `MELHOR_ENVIO_WEBHOOK_SECRET`.
3. Cadastre a URL pública HTTPS da loja com o caminho `/api/webhooks/melhorenvio` em **Integrações → Área Dev. → Novo Webhook**. Use o secret e as etiquetas do ambiente correspondente a `MELHOR_ENVIO_SANDBOX`.
4. Mantenha a fila de notificações configurada com o Resend e o cron de pedidos. O WhatsApp de postagem usa o modelo já configurado e aguarda o código de rastreio e o consentimento do cliente.

A postagem atualiza o pedido para **Enviado**, mesmo quando o código de rastreio chega depois. A confirmação de entrega atualiza o pedido para **Entregue**. Entrega não concluída, pausada, suspensa ou cancelada após a postagem entra no histórico e gera um e-mail por tipo de ocorrência. Os eventos internos de compra ou geração da etiqueta ficam no provedor. Atualizações atrasadas ainda podem preencher o rastreio, sem reabrir uma entrega concluída.

Para homologar, gere uma etiqueta de sandbox e acompanhe o fluxo até a entrega. Confira a linha do tempo e a fila de mensagens após a postagem e a entrega. O Melhor Envio envia webhooks apenas para as etiquetas geradas pelo aplicativo que recebeu o cadastro do endpoint.

[Documentação oficial dos webhooks](https://docs.melhorenvio.com.br/docs/webhooks)
