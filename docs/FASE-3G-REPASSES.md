# Repasse e acompanhamento de dropshipping

Aplique `0022_supplier_order_items.sql`. Quando um pedido físico com vínculo de fornecedor é pago, a loja registra um repasse por item, com fornecedor, SKU, quantidade, custo e prazo de postagem. Alterações posteriores no catálogo não modificam o registro do item. Pedidos pagos antes da migração não entram na fila automaticamente.

- **E-mail.** Com `DROPSHIPPING_EMAIL_ENABLED=1`, credenciais do Mercado Pago e o remetente do Resend configurados, programe `GET /api/cron/repassar-fornecedores` a cada cinco minutos, com o mesmo `CRON_SECRET` dos demais jobs. O fornecedor e o endereço de pedidos precisam continuar ativos. Cada item tem uma chave de idempotência no Resend. A loja faz até oito tentativas dentro de 23 horas a partir da primeira. Se o endereço mudar ou a tentativa não for confirmada, confira o provedor antes de concluir o repasse manualmente.
- **Planilha.** Em **Admin → Pedidos → Repasses de dropshipping**, baixe o XLSX de um item, entregue-o ao fornecedor pelo canal combinado e confirme o repasse no painel.
- **API.** Cadastre o canal e use a confirmação manual até integrar o contrato da API daquele fornecedor.

O painel mostra itens aguardando postagem, atrasos e itens postados ou entregues. O prazo começa no pagamento e usa períodos de 24 horas. O operador registra o rastreio e a entrega de cada item. A marcação de todo o pedido como enviado aguarda os itens de fornecedor. Pedidos com fornecedor exigem o preparo separado das postagens, inclusive para itens da loja em pedidos mistos. A etiqueta única do painel não é emitida para esses pedidos.

O e-mail e a planilha incluem apenas os dados de postagem e do item necessários ao fornecedor. Cadastre como destinatário o endereço de pedidos autorizado pelo fornecedor.

[Chaves de idempotência do Resend](https://resend.com/docs/dashboard/emails/idempotency-keys)
