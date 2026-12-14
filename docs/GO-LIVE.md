# Checklist de lançamento

Registre a revisão Git, o ID do deployment de produção, o responsável pela liberação e a data de cada verificação. As caixas abaixo dependem de evidência no ambiente indicado.

## Homologação

- [ ] O comando `npm run check:staging` passou no ambiente de teste e os projetos separados foram conferidos. [Ambientes e migrações](AMBIENTES-E-CI.md#conferir-staging)

- [ ] Os checks do release passaram em Chromium, WebKit móvel e Supabase local. A cobertura de linhas atingiu 80% no conjunto de regras de negócio. [Cobertura](FASE-10F-COBERTURA.md)
- [ ] As rotas de home, categoria, produto e checkout com item passaram na auditoria Lighthouse móvel em staging. Valide também o fluxo por teclado e com leitor de tela. [Desempenho](FASE-10C-DESEMPENHO.md) · [Acessibilidade](FASE-10B-ACESSIBILIDADE.md)
- [ ] Pix e cartão de teste atualizaram o pedido e liberaram o produto elegível. Confira login, e-mail, download e, se houver venda física, cotação, rastreio e repasse ao fornecedor.
- [ ] A equipe financeira conferiu a emissão e o cancelamento em homologação. [Fila fiscal](FASE-4E-FISCAL.md)

## Produção

- [ ] Projetos e credenciais de produção confirmados com `npm run check:production` no ambiente autorizado. Configure a URL canônica, as chaves do Supabase e do Mercado Pago, Turnstile, Upstash, os segredos de cron e o envio transacional. Separe os segredos de staging. [Ambientes e migrações](AMBIENTES-E-CI.md)
- [ ] Catálogo real, preços, estoque, capas e arquivos privados validados. A base e as páginas públicas exibem conteúdo real. Confira as avaliações verificadas dos produtos e registre a autorização para qualquer depoimento usado em divulgação. As migrações de produção foram aplicadas sem o seed de demonstração.
- [ ] A coleção **Venda Mais. Venda Melhor.** foi carregada em rascunho e conferida. Use o lote local com os dois ZIPs originais, os CSVs e a pasta `capas`. Rode primeiro `python scripts/importar-ebooks-caze.py <pasta-do-lote> <pasta-dos-zips>` para validar os 115 arquivos e o preço de R$ 19,99. No ambiente autorizado, carregue `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` fora do repositório e acrescente `--apply https://<projeto>.supabase.co`. O comando vincula cada PDF ao bucket privado `digital` e cada capa ao bucket público `produtos`. Ele pode ser repetido com o mesmo lote para retomar uma execução interrompida. Depois da importação, confira o preço, o acesso ao PDF por usuário comprador e o bloqueio para visitantes antes de publicar a coleção.
- [ ] Domínio conectado, certificados HTTPS válidos e URLs canônicas corretas. Para o e-mail, rode `npm run check:email-dns -- exemplo.com.br send.exemplo.com.br resend` com o domínio remetente, o host SPF e o seletor DKIM informados pelo provedor. Informe o domínio DMARC como quarto argumento quando a política aplicável estiver no domínio pai. A consulta verifica os registros publicados. Confira a autenticação nos cabeçalhos de uma mensagem de teste recebida na caixa de destino. [Domínios na Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Domínios verificados no Resend](https://resend.com/docs/dashboard/domains/introduction)
- [ ] O comando `npm run check:release -- https://seudominio.com.br slug-do-produto` passou. Ele verifica páginas públicas, redirecionamento da conta, domínios nos sitemaps e proteção da sondagem operacional por HTTP, sem enviar credenciais. Em caso de pendência, a saída descreve a condição que falhou. O slug é opcional. Use `--revision` com o SHA completo para confirmar a revisão da home. Em staging, acrescente `--staging` para conferir `noindex` e ausência do anúncio de sitemap.

- [ ] Na publicação inicial da seleção externa, a sondagem com `--catalog-only` confirmou a home, a página `/selecao` com busca e a mensagem de compras pausadas. As verificações de transações, reembolso e piloto se aplicam à abertura de vendas.
- [ ] Razão social, CNPJ, contato, termos, privacidade, trocas e informações de entrega aprovados pelos responsáveis. Confirme as preferências de cookies na loja e publique as integrações de marketing conforme a homologação.
- [ ] Webhook de produção em `/api/webhooks/mercadopago` cadastrado. Faça um pagamento real de baixo valor autorizado pela operação e registre a cobrança, o pedido confirmado, a entrega e a notificação. [Webhooks do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
- [ ] Reembolso real do pedido controlado confirmado no gateway e refletido na loja. Verifique o acesso digital e a revisão fiscal quando aplicáveis.
- [ ] Documento fiscal de produção emitido pelo canal aprovado pelo contador e conferido no pedido do cliente. Se usar a emissão assistida da Focus NFe, configure o ambiente produtivo e confirme a emissão pelo painel. [Fila fiscal](FASE-4E-FISCAL.md) · [Portal de notas](FASE-4F-NOTAS.md)
- [ ] Backup recente conferido. Teste restauração de banco e objetos privados do Storage em ambiente separado. [Evidências da restauração](runbooks/INCIDENTES-DA-LOJA.md#evidências-da-restauração) · [Backups do Supabase](https://supabase.com/docs/guides/platform/backups)
- [ ] Agendamentos verificados no painel **Operação**. Gere um alerta controlado e confirme a entrega à pessoa de plantão. Revise idade das filas, falhas consecutivas e pedidos pagos sem nota. [Operação e filas](FASE-8C-OPERACAO.md)

## Abertura gradual de 72 horas

1. Depois de registrar as verificações de produção, defina CHECKOUT_ACCESS_MODE=pilot e informe os e-mails convidados em CHECKOUT_PILOT_EMAILS, separados por vírgula. Após o deploy, confirme com uma conta de teste convidada que o e-mail confirmado da conta coincide com o e-mail do pedido. Confira que uma conta de fora da lista e um visitante sem sessão recebem uma mensagem de acesso por convite. Mantenha a divulgação restrita por 72 horas.
2. Acompanhe pagamentos aprovados e pendentes, idade das filas, entrega digital ou física, reembolsos, notas e chamados de suporte. Registre a revisão ao fim de cada dia e investigue discrepâncias pelo ID do pedido.
3. Em caso de cobrança sem confirmação, quebra de entrega, erro fiscal ou exposição de dados, suspenda a ampliação e siga o runbook. Quando o incidente exigir suspensão de novas compras, use CHECKOUT_ACCESS_MODE=paused e faça um novo deploy. Reavalie os pedidos afetados antes de retomar. [Resposta a incidentes](runbooks/INCIDENTES-DA-LOJA.md)
4. Ao fim das 72 horas, a operação revisa as pendências e registra a decisão de abertura pública. Para liberar compras ao público, defina CHECKOUT_ACCESS_MODE=open, remova a lista e confirme o checkout após o deploy.

Os modos pilot e paused restringem pedidos novos. As tentativas válidas que já têm um pedido poderão ser retomadas com a mesma chave de checkout. A consulta de pedidos e o processamento de webhooks continuam disponíveis.

## Sondagem pública de 07/12/2026

O endereço cadastrado no GitHub respondeu às verificações de checkout público e robots. A home exibe o modo demonstração e responde sem o cabeçalho CSP. A rota da conta respondeu HTTP 200 sem redirecionar, o sitemap retornou uma lista de URLs no lugar do índice esperado e a rota de sondagem operacional respondeu HTTP 404. Repita a sondagem após identificar a implantação de revisão no domínio planejado. [Endereço público cadastrado](https://magazinecaze.vercel.app)
