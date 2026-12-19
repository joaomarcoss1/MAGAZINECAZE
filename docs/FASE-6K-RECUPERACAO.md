# Recuperação de vendas

## Pix

O cliente pode pedir um lembrete por e-mail no checkout. A fila programa a tentativa dez minutos antes do vencimento e consulta o Mercado Pago antes de enviar. O WhatsApp transacional continua condicionado à escolha feita no pedido. Agende `GET /api/cron/notificar-pedidos` pelo menos a cada cinco minutos para que o lembrete seja processado dentro da janela.

## Carrinho por e-mail

Aplique `0042_cart_recovery_emails.sql`. Configure o Resend com `RESEND_API_KEY`, `ORDER_EMAIL_FROM` e domínio verificado. Programe `GET /api/cron/recuperar-carrinhos` a cada cinco minutos com `Authorization: Bearer <CRON_SECRET>`. Depois da configuração e do teste com uma caixa de e-mail controlada, habilite `CART_RECOVERY_EMAIL_ENABLED=1`.

A pessoa titular ativa a opção em **Minha conta → Meus dados**. O sistema só usa o e-mail confirmado da conta. Com o carrinho preenchido e sem pedido posterior, verifica os intervalos de 1h e 24h. Carrinho vazio, nova versão, compra ou cancelamento do consentimento invalidam a verificação anterior. Cada e-mail inclui um link de cancelamento e os cabeçalhos de descadastro direto.

[API de e-mail do Resend](https://resend.com/docs/api-reference/emails/send-email)

## Carrinho por WhatsApp

A migração `0043_cart_recovery_whatsapp.sql` adiciona uma opção independente em **Minha conta → Meus dados**. O número vem da compra paga mais recente em que o cliente autorizou mensagens de pedido. O envio ainda exige um segundo aceite, específico para recuperação do carrinho. Se o número elegível mudar, o cliente autoriza novamente. O link da mensagem permite desativar o canal.

Cadastre no WhatsApp Business um modelo de marketing `pt_BR` com dois parâmetros no corpo, na ordem **link do carrinho** e **link de cancelamento**. Após aprovação e teste com um número controlado, configure `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_CART_TEMPLATE` e habilite `CART_RECOVERY_WHATSAPP_ENABLED=1`. O mesmo agendamento atende ambos os canais. O WhatsApp tem uma tentativa por etapa para evitar uma segunda mensagem em caso de resposta inconclusiva do provedor.

[Modelos para WhatsApp Business](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)
