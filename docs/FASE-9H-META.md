# Fase 9H · Conversions API da Meta

O checkout prepara uma conversão `Purchase` se o comprador consentiu com marketing. A confirmação do pagamento libera a fila, que revalida o consentimento e o status do pedido antes de enviar. O evento usa uma referência exclusiva de conversão em `event_id`, o valor pago em BRL e os identificadores de catálogo. A origem é a URL pública do checkout. Para correspondência, a Meta recebe um identificador pseudônimo, o agente do navegador e os cookies `_fbp` e `_fbc` válidos quando disponíveis. [Parâmetros para eventos web](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/v25.0/)

## Homologação

1. Aplique a migração `0071_meta_purchase_events.sql`. Configure `NEXT_PUBLIC_SITE_URL` com a origem HTTPS, `META_PIXEL_ID`, `META_CONVERSIONS_TOKEN` e `META_EXTERNAL_ID_SECRET`. Use um segredo estável e aleatório de pelo menos 32 caracteres.
2. Configure `META_TEST_EVENT_CODE` com o código do Gerenciador de Eventos e habilite `META_CONVERSIONS_ENABLED=1` no ambiente de teste.
3. Programe `GET /api/cron/enviar-meta` a cada cinco minutos, autenticado com `Authorization: Bearer <CRON_SECRET>`.
4. Pague um pedido de teste com marketing autorizado e verifique nome, moeda, valor e identificador no Gerenciador de Eventos. Repita os cenários com revogação antes do envio e pagamento confirmado duas vezes.

Cada pedido é reservado para um único despacho à Meta. Se a resposta estiver ausente ou incompleta, confira o Gerenciador de Eventos pelo `event_id` antes de tomar qualquer ação manual. A entrega confirmada exige `events_received=1`. O job registra as contagens em `analytics.meta.purchases`.
