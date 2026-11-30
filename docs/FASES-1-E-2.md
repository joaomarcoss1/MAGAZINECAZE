# Verificação das Fases 1 e 2

## Fase 1: catálogo

A busca usa PostgreSQL em português, ignora acentos e tem sugestões por prefixo para produtos e categorias. O teste SQL anterior com cinco mil produtos foi suficiente para manter o Postgres como primeira opção. Para uma segunda etapa, o Typesense oferece tolerância ajustável a erros e sinônimos. Um índice externo acrescentaria uma fila durável de sincronização e custos de operação. Compare a qualidade em buscas reais antes de adicioná-lo. [Documentação de busca](https://typesense.org/docs/27.1/api/search.html) e [sinônimos](https://typesense.org/docs/28.0/api/synonyms.html).

Em staging isolado, aplique as migrações e rode scripts/staging-catalog-fixture.sql no SQL Editor. O arquivo cadastra cinco mil produtos identificados por STAGING-F1-. Rode node scripts/measure-catalog.mjs https://seu-staging para medir p95 HTTP com 30 amostras por cenário. O comando inclui rede e transferência. Use o painel do deploy para identificar a latência do servidor e Chrome DevTools ou Lighthouse para medir LCP no perfil 4G. Os limites do roteiro são 300 ms no servidor e 2,5 s de LCP. Registre os resultados antes de marcar a homologação como concluída. Não aplique o fixture em produção.

## Fase 2: checkout e pagamentos

A partir das migrações 0007–0011, um checkout envia Idempotency-Key UUID e o servidor grava pedido, itens e reserva em uma transação. A mesma chave com outro conteúdo é rejeitada. Um pedido pendente só libera a reserva quando o cancelamento ou a expiração é seguro. Em caso de resposta incerta do gateway, revise a referência externa no Mercado Pago; o sistema preserva a reserva até conhecer o resultado. O webhook e o reconciliador verificam referência, meio, moeda e valor. Estorno integral ou chargeback marcado no pagamento remove o acesso digital. Um reembolso parcial mantém o acesso por padrão. Reembolso não repõe estoque já vendido.

Cupons são cadastrados por enquanto pelo operador do banco em public.coupons. Use código em maiúsculas, início e fim, percentual ou valor fixo, limite total ou por CPF e restrição opcional por produto e categoria. O cálculo e a contagem de usos são transacionais. O código do cupom aparece no checkout do comprador e o valor final no pedido ou na página do provedor.

Preserve os limites de IP configurados na Fase 0. O checkout também limita novas tentativas por CPF via Upstash. O CEP é consultado pelo servidor com fallback de provedor. O carrinho de conta usa RLS e sincroniza em novas visitas com o armazenamento local.

Configure CRON_SECRET e programe GET /api/cron/reconciliar-pedidos a cada dez minutos, com Authorization: Bearer seguido do segredo. O job também tenta cancelar Pix vencido e só libera estoque quando o provedor confirma ou quando a loja sabe que a criação nunca foi iniciada. O processamento em lote é limitado a vinte pedidos por execução. Monitore a fila e a frequência antes de campanhas de alto volume. O Checkout Pro continua sendo a opção de cartão nesta etapa. Pagamentos rejeitados no Checkout Pro não cancelam um pedido imediatamente porque o comprador ainda pode tentar novamente.

Configure RESEND_API_KEY e ORDER_EMAIL_FROM, com domínio verificado. Programe GET /api/cron/notificar-pedidos no mesmo esquema, preferencialmente em execução separada. O banco grava eventos de pedido, aprovação e estorno integral. O envio ocorre fora do webhook e usa chaves por evento para reduzir duplicações. Revise eventos com doze tentativas e nenhum envio em order_notifications. Em staging use dados de teste e caixas de e-mail controladas.

Ainda pendentes para concluir o escopo integral da Fase 2: cartão transparente Card Payment Brick e 3DS, regras de parcelamento configuráveis, promoções com calendário e kits, autopreenchimento e sugestão de domínio, regras antifraude de cartão e e-mail descartável, templates React Email, WhatsApp e notificação de envio vinculada à logística. Boleto e segundo gateway são opcionais no roteiro. A homologação deve exercitar Pix aprovado e expirado, cartão recusado e reembolso parcial/total no sandbox, além de verificar a operação dos agendamentos.
