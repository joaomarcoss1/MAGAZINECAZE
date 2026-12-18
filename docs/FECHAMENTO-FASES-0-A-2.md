# Fechamento das Fases 0, 1 e 2

Integre este PR cumulativo depois de revisar o diff e homologar as integrações. Ele reúne o trabalho dos PRs anteriores. Aplique as migrações em ordem no staging antes de publicar a aplicação. Mantenha as migrações e as credenciais de teste isoladas de produção.

## Pagamentos e estoque

- Checkout Pro continua disponível. Para habilitar o Card Payment Brick, configure NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY da mesma integração do token privado. O sistema exige uma sessão curta assinada para a página do cartão e processa somente o token do SDK. O preço vem do pedido gravado. O provedor decide se exige o desafio 3DS. O Status Screen recebe os campos do desafio retornados pelo provedor.
- O Brick consulta os metadados do token no Mercado Pago antes de cobrar. O agrupamento de tentativas usa os dígitos mascarados e a validade fornecidos pelo provedor, protegidos por HMAC no Redis. É um agrupamento aproximado, pois cartões distintos podem compartilhar esses valores. Permanecem os limites de IP e CPF. No Checkout Pro, o controle de cartão é feito pelo próprio provedor.
- Em staging, confirme que GET /v1/card_tokens/{id} retorna os dados mascarados para a conta usada. Teste cartão aprovado, com desafio, recusado e perda de conexão. Teste também Pix aprovado e vencido, reembolso parcial e integral e conciliação sem webhook. Para problemas de 3DS, confira o console no navegador e o retorno do provedor.
- Cadastre kits físicos na tabela catalog_kit_components, informando o ID do produto vendido, o ID de cada componente e a quantidade. O produto do kit tem preço e limite de estoque próprios. Os componentes devem ser físicos, publicados e ter estoque. Os kits não podem conter kits. A compra reserva o produto e os componentes na mesma transação. Para separar um pedido, consulte as reservas consumidas. O cadastro da composição nesta entrega é feito pelo operador do banco.

## Notificações

- No painel Pedidos, registre o código de rastreio e marque como enviado. Disponível para pedidos pagos com item físico. O e-mail de envio usa o código informado e a mesma fila de notificações do checkout. Etiqueta e rastreio com transportadoras pertencem à Fase 3.
- WhatsApp depende de consentimento por compra. Preencha WHATSAPP_GRAPH_VERSION, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PIX_TEMPLATE e WHATSAPP_SHIPMENT_TEMPLATE. Ative NEXT_PUBLIC_ORDER_WHATSAPP_ENABLED=1 no build após aprovar e validar os dois templates Meta pt_BR. O template Pix recebe número do pedido e URL do pedido no corpo. O template de envio recebe número do pedido e código de rastreio. O lembrete só é elegível quando o Pix continua pendente e válido.
- Use destinatários controlados em staging. Confirme o processamento pelo endpoint de notificações e o histórico dos provedores. Nenhuma mensagem real é necessária para validar a criação da fila no CI.

## Evidências para o fechamento

- Fase 0: validar configuração de staging e os checks exigidos na branch padrão antes de integrar.
- Fase 1: rodar o fixture e o teste de desempenho descritos em FASES-1-E-2.md. Registrar p95 no servidor e LCP em 4G. Aplicar o agendamento do Supabase Cron para importações e testar no ambiente.
- Fase 2: validar sandbox, Redis, agendamentos, Resend e Meta com contas de teste. Confirmar no painel a capacidade de conciliação e emissão de notificações no volume esperado.
