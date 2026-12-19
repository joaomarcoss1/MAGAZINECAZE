# Resposta a incidentes da loja

Registre o início e o fim em UTC, o ambiente, o ID do deployment e as rotas afetadas. Nomeie um responsável pela decisão e outro pela verificação. Use IDs de pedido e de pagamento para correlacionar os eventos. Registre dados do comprador e segredos apenas nos sistemas de origem.

Consulte **Admin → Operação**, as métricas `payment.checkout_ms` e `ops.queue.oldest_seconds` e os logs estruturados de pagamento. Compare com o intervalo anterior ao incidente. [Painel de operação](../FASE-8C-OPERACAO.md)

## Gateway de pagamento indisponível

1. Consulte a situação do provedor e compare as respostas do checkout de Pix e cartão. Confirme se a falha começa antes ou depois de o pedido aparecer no painel. Registre o primeiro horário e o último pagamento confirmado. [Status do Mercado Pago](https://status.mercadopago.com/)
2. Preserve pedidos já criados para reconciliação. Use o mesmo pedido ao investigar uma cobrança em andamento. Se houver comunicação ao cliente, informe que o estado do pagamento será confirmado após a consulta ao provedor.
3. Quando a API voltar, consulte os pagamentos do intervalo do incidente. Compare referência do pedido, moeda, valor e estado. Use a API e o worker de reconciliação para atualizar pedidos.
4. Encerre após confirmar um checkout controlado, o webhook correspondente e os pedidos discrepantes identificados na janela. [Reconciliação de pedidos](../FASES-1-E-2.md)

## Banco indisponível ou corrompido

1. Confirme se a indisponibilidade abrange Data API, Auth e Storage. Compare os ambientes, o histórico de deploy e as métricas do projeto. Mantenha registro dos horários em que houve gravações válidas. [Status do Supabase](https://status.supabase.com/)
2. Se for necessário recuperar dados, escolha, com o responsável pelo banco, o último ponto íntegro e estime o intervalo de gravações que terão de ser reconciliadas. Valide o backup em um projeto de recuperação antes de apontar a loja para ele.
3. Confira pedidos, reservas, clientes, permissões, notas e arquivos privados. Restaure os objetos do Storage a partir da cópia correspondente quando necessário. O backup do banco restaura metadados do Storage. [Backups e restauração do Supabase](https://supabase.com/docs/guides/platform/backups)
4. Compare as cobranças confirmadas no provedor com o banco recuperado, inclusive as iniciadas após o ponto restaurado. Libere gravações quando o checkout, os webhooks e o acesso ao conteúdo pago passarem pela verificação controlada.

### Evidências da restauração

- Registre o ambiente e o ponto recuperado, o horário em UTC e a revisão da aplicação. Confirme o isolamento do ambiente restaurado e use credenciais de teste. Confira os agendamentos e os destinos dos webhooks antes de habilitar processadores. Em cópias físicas, jobs ativos podem voltar ativos. [Jobs em projetos restaurados](https://supabase.com/kb/troubleshooting/how-to-stop-pg_cron-jobs-from-running-on-a-restored-project-or-branch)
- Use um pedido de referência. Compare valor, identificador de pagamento, reserva, fila e prazo do acesso digital. Com duas contas de teste, verifique que o titular abre o pedido e o documento fiscal e que outra conta recebe uma recusa.
- Restaure os arquivos do Storage a partir da cópia correspondente. Compare tamanho e checksum de um arquivo de entrega e de uma nota. Confira o download pelo titular, o bloqueio para outra conta e se o bucket continua privado. [Objetos do Storage e backups de banco](https://supabase.com/docs/guides/platform/backups)

Em 07/12/2026, um dump lógico de PostgreSQL 17 com dados fictícios foi carregado em um segundo banco local. Foram conferidos o pedido pago, a validade do acesso digital, a nota publicada, as revisões da fila de pagamentos, os metadados dos arquivos privados e a leitura restrita ao titular. A restauração dos arquivos binários e a recuperação do backup hospedado ainda precisam ser verificadas no ambiente separado.

Os testes `pdf-delivery.spec.ts` e `customer-invoices.spec.ts` copiam arquivos fictícios para disco, restauram os bytes pelos caminhos originais e conferem tamanho, SHA-256, configuração privada e acesso pela aplicação. Rode `npm run test:e2e -- pdf-delivery.spec.ts customer-invoices.spec.ts` com Supabase local. O ensaio usa somente os arquivos criados por esses testes.

## Webhook parado ou fila crescendo

1. No painel do Mercado Pago, compare horário de entrega, resposta HTTP e URL esperada `/api/webhooks/mercadopago`. Se a loja responde 401, confira a configuração da assinatura e o ambiente da credencial. [Webhooks do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
2. Com a fila habilitada, compare o recebimento com o agendamento de `/api/cron/processar-pagamentos`, a idade do item mais antigo e as tentativas em revisão. Um HTTP 201 indica que a notificação foi gravada.
3. Reinicie o agendamento ou volte temporariamente à sincronização direta conforme a causa. Mantenha o worker disponível até drenar os itens já recebidos. Use o reenvio do provedor para as notificações pendentes depois de corrigir a causa. [Fila de pagamentos e retorno à sincronização direta](../FASE-8A-FILA-PAGAMENTOS.md)
4. Confira pedidos pagos sem atualização por meio da reconciliação e acompanhe os contadores até o volume habitual. Registre o intervalo reaplicado e as discrepâncias restantes.

## Chave ou credencial exposta

1. Identifique fornecedor, ambiente, alcance e janela da exposição. Remova a disponibilidade da credencial no local identificado e preserve registros de auditoria.
2. Crie a credencial substituta no fornecedor e atualize os consumidores autorizados. Em caso de uso ativo indevido, revogue a credencial comprometida imediatamente e coordene a interrupção dos fluxos afetados. Para chaves JWT legadas do Supabase, confira se a exposição atingiu só a chave de serviço ou o segredo de assinatura. [Rotação de chaves do Supabase](https://supabase.com/docs/guides/auth/signing-keys)
3. Valide checkout, assinatura de webhooks e jobs com a credencial nova. A troca da chave de serviço também invalida os cookies e tokens de curta duração que a loja assina com ela.
4. Revogue a chave antiga, confirme o encerramento do acesso e preserve os IDs dos eventos relacionados para acompanhamento.

## Rollback de deploy

1. Identifique o último deployment íntegro e compare as migrações aplicadas com os recursos esperados por essa versão. Salve os IDs das versões e o resultado de verificação em staging.
2. Faça a reversão pelo painel da Vercel com a autorização do responsável. Verifique o domínio, os valores de configuração da versão restaurada e os cron jobs. O rollback do app preserva o estado atual do banco e pode restabelecer a configuração de cron anterior. [Instant Rollback na Vercel](https://vercel.com/docs/instant-rollback)
3. Rode a verificação de catálogo, login, checkout e webhook. Com fila ativa, preserve um deployment compatível para drenar as notificações pendentes.
4. Após corrigir a causa, promova o deployment validado e confira a retomada da atribuição automática do domínio de produção. [Retomada após rollback na Vercel](https://vercel.com/docs/instant-rollback#undo-a-rollback)

## Encerramento

Registre a causa, as rotas recuperadas, os pedidos que precisaram de reconciliação e a confirmação dos responsáveis. Guarde o horário da próxima revisão e o responsável por cada pendência.
