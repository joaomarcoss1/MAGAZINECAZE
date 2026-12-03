# Recuperação de vendas

## Pix

O cliente pode pedir um lembrete por e-mail no checkout. A fila programa a tentativa dez minutos antes do vencimento e consulta o Mercado Pago antes de enviar. O WhatsApp transacional continua condicionado à escolha feita no pedido. Agende `GET /api/cron/notificar-pedidos` pelo menos a cada cinco minutos para que o lembrete seja processado dentro da janela.

## Carrinho por e-mail

Aplique `0042_cart_recovery_emails.sql`. Configure o Resend com `RESEND_API_KEY`, `ORDER_EMAIL_FROM` e domínio verificado. Programe `GET /api/cron/recuperar-carrinhos` a cada cinco minutos com `Authorization: Bearer <CRON_SECRET>`. Depois da configuração e do teste com uma caixa de e-mail controlada, habilite `CART_RECOVERY_EMAIL_ENABLED=1`.

A pessoa titular ativa a opção em **Minha conta → Meus dados**. O sistema só usa o e-mail confirmado da conta. Com o carrinho preenchido e sem pedido posterior, verifica os intervalos de 1h e 24h. Carrinho vazio, nova versão, compra ou cancelamento do consentimento invalidam a verificação anterior. Cada e-mail inclui um link de cancelamento e os cabeçalhos de descadastro direto.

[API de e-mail do Resend](https://resend.com/docs/api-reference/emails/send-email)
