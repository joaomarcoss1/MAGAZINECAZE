# Prontidão para produção — Magazine Cazé

Data: 23/12/2026 · Branch analisada: `claude/integracao-completa`, que junta o Codex, os ajustes de produção e o redesign.
Fora do escopo: o meio de pagamento. O Mercado Pago já está preparado e só faltam as chaves.

## Onde o sistema está hoje

| Área | Situação |
| --- | --- |
| Código | TypeScript estrito, lint limpo, 88 testes unitários e 16 testes E2E passando (incluindo acessibilidade WCAG AA com axe) |
| Banco | 80 migrações e cerca de 55 tabelas, todas com RLS e permissão por coluna. A busca usa o full-text do Postgres (`catalog_pt`) |
| Segurança | CSP, HSTS, X-Frame-Options, Turnstile, limite de requisições com Redis no checkout, pedidos e downloads. Painel admin com áreas por função |
| Desempenho | Catálogo em cache (`unstable_cache` + ISR de 5 min). Home com 172 KB de HTML e 27 imagens |
| Operação | 10 rotinas agendadas, Sentry pronto (sem DSN), runbook de incidentes, CI com Lighthouse |
| Modelo de venda | Loja própria (digitais e físicos), dropshipping com fornecedores, afiliados e produtos de parceiros (link externo) |

A base é sólida para **uma loja**. O que falta para uma **plataforma multiuso, com vários segmentos, vendedores e alto tráfego** está abaixo, por prioridade.

---

## P0 — Antes de abrir para o público (bloqueia o lançamento)

1. **Dados da empresa nas variáveis da Vercel**: `NEXT_PUBLIC_COMPANY_LEGAL_NAME`, `_CNPJ`, `_ADDRESS`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_PRIVACY_OFFICER_*`. Sem eles, o build de produção recusa sair do modo vitrine. O CDC e a LGPD também exigem esses dados.
2. **Banco do Supabase conferido**: aplicar as 80 migrações (incluindo a nova `0080_external_products.sql`) e o `seed.sql` no projeto `cutprccvurwysxmhxlsx`, e confirmar com `supabase migration list`. Hoje não há como verificar daqui.
3. **Rotinas a cada poucos minutos**: no plano Hobby da Vercel, as 10 rotinas rodam 1x por dia. Reconciliar pagamentos, notificar pedidos e processar a fila precisam rodar a cada 5–15 min. Há dois caminhos: Vercel Pro ou mover essas rotinas para o `pg_cron` do Supabase, chamando as rotas com `CRON_SECRET`.
4. **Monitoramento ligado**: `SENTRY_DSN` e `NEXT_PUBLIC_SENTRY_DSN`, mais alertas no Sentry (erro novo, pico de 5xx) e um uptime externo (Better Stack ou UptimeRobot) em `/` e em uma rota de saúde a criar (`/api/saude`, com teste rápido no banco).
5. **E-mail transacional**: `RESEND_API_KEY` + `ORDER_EMAIL_FROM`, num domínio próprio com SPF, DKIM e DMARC. Sem isso, confirmação de pedido e recuperação de senha não chegam.
6. **Domínio próprio** (ex.: `magazinecaze.com.br`) no lugar do `*.vercel.app`, que passa menos confiança e prejudica o SEO e a entrega de e-mails.
7. **Backups testados**: Supabase Pro com PITR (restauração para qualquer momento) e um teste de restauração documentado.
8. **Links de afiliado**: hoje os produtos de parceiros (Amazon e KaBuM) não levam sua tag de afiliado, então você não recebe comissão. É preciso cadastrar as tags e rever os preços de referência, que ficam desatualizados.

## P1 — Robustez para muitos acessos por minuto

### Infraestrutura
- **Supabase Pro**, com instância de computação dimensionada (Small ou Medium) e **Supavisor** (pool de conexões) para tudo que conecta direto ao Postgres. O acesso pelo PostgREST já é agrupado.
- **Réplica de leitura** para o catálogo quando houver milhares de visitas simultâneas. Escritas (pedidos e estoque) continuam no primário.
- **Redis obrigatório em produção**. Hoje o limite de requisições depende dele; sem Redis, cada instância serverless conta sozinha e o limite deixa de funcionar.
- **Vercel Firewall/WAF**: regras contra bots, bloqueio por país se fizer sentido e o *Attack Challenge Mode* pronto para picos.

### Pontos de carga no código
- **Busca sem cache por termo**: `/api/busca` (autocomplete) e `/produtos?q=` vão ao Postgres a cada termo novo. O cache de 60 s na CDN só ajuda em termos repetidos. Falta pôr essas rotas no limite de requisições do `proxy.ts` e, acima de cerca de 50 mil produtos, migrar a busca para **Meilisearch, Typesense ou Algolia**, com tolerância a erro de digitação, sinônimos e filtros rápidos.
- **`/api/produtos`** (favoritos e vistos recentemente) também está sem limite de requisições. Ela deve aceitar no máximo cerca de 50 IDs por chamada.
- **`generateStaticParams` com 500 produtos** no build: com catálogo grande, o build fica lento. Melhor gerar só os 100–200 mais vendidos e deixar o resto sob demanda (ISR).
- **Imagens externas** (KaBuM e Amazon) passam pelo otimizador da Vercel, que tem cota. Em escala, use o Supabase Storage ou Cloudinary com uma CDN própria, e defina `minimumCacheTTL` alto.
- **Estoque sob concorrência**: as reservas (`stock_reservations` e `variant_reservations`) existem. Precisam de um teste de carga com dezenas de compras simultâneas do último item.

### Testes de carga e de confiabilidade
- Testes com **k6** ou **Artillery**: home, categoria, produto, busca e checkout simulado, subindo de 50 a 500 usuários simultâneos. Meta: p95 < 800 ms nas páginas e < 1,5 s no checkout, sem nenhum erro 5xx.
- **Staging separado de verdade**: outro projeto Supabase e outro projeto Vercel. Toda migração passa por staging antes de produção.

## P1 — Marketplace multiuso (vários vendedores e segmentos)

O modelo atual tem **um vendedor** (a loja) mais fornecedores de dropshipping e afiliados. Para ser um marketplace aberto, faltam:

1. **Vendedores (sellers)**: tabela `sellers` (CNPJ/CPF, razão social, endereço, conta bancária, status), `seller_id` em `products` e em `order_items`, e RLS para cada vendedor ver só o que é dele.
2. **Cadastro e verificação de vendedor (KYC)**: envio de documentos, aprovação manual no admin e termos de uso específicos para vendedores.
3. **Painel do vendedor** (`/vendedor`): produtos, estoque, pedidos, etiquetas de envio, saldo e repasses.
4. **Pedido dividido por vendedor**: um carrinho com itens de 3 vendedores gera 3 sub-pedidos, cada um com frete e prazo próprios. Hoje o pedido é único.
5. **Comissão e repasse**: taxa por categoria ou vendedor, extrato e saque. Isso se resolve com o *split* de pagamento do Mercado Pago (Marketplace), sem mexer no meio de pagamento já escolhido.
6. **Categorias com atributos por segmento**: moda (tamanho e cor), eletrônicos (voltagem e garantia), alimentos (validade). `product_attributes` e `product_variants` já existem; falta um **modelo de atributos por categoria**, com campos obrigatórios e filtros próprios.
7. **Moderação**: fila de aprovação de produtos novos, denúncias, lista de itens proibidos e bloqueio de vendedor.
8. **Reputação**: nota do vendedor, taxa de cancelamento e prazo de envio, como no Mercado Livre.
9. **Mensagens comprador ↔ vendedor** com moderação e filtro de contato externo.
10. **Disputas e devoluções** com mediação da plataforma. A tabela `order_returns` já existe.

## P1 — Segurança e conformidade

- **CSP com nonce** em vez de `'unsafe-inline'` nos scripts.
- **2FA obrigatório** para contas da equipe (admin e conteúdo) no Supabase Auth.
- **Log de auditoria** (`audit_log` existe) cobrindo todas as ações de admin e vendedor, com retenção definida.
- **LGPD**: encarregado (DPO) nomeado, exportação e exclusão de dados (já existe `privacy_requests`; falta ligar `PRIVACY_ACCOUNT_DELETION_ENABLED`), registro das operações de tratamento e política de retenção.
- **Varredura de dependências** no CI (Dependabot ou Renovate) e varredura de segredos (gitleaks).
- **Teste de invasão** (pentest) antes de abrir para vendedores de fora.

## P2 — Operação e crescimento

- **Fiscal**: emissor de NF-e/NFS-e em produção (`processar-fiscal` e as tabelas fiscais existem; falta o provedor e o certificado).
- **Logística**: Melhor Envio em produção (`MELHOR_ENVIO_TOKEN`, CEP de origem, etiquetas) e rastreio na página do pedido.
- **Notificações**: WhatsApp oficial (Cloud API) para status de pedido; e-mails de carrinho abandonado (o código existe, desligado por variável).
- **SEO**: sitemap por segmento (já é paginado), dados estruturados por tipo de produto, páginas de categoria com texto próprio e o Google Merchant Center para aparecer no Google Shopping.
- **Analytics**: GA4 e Meta (rotinas prontas, faltam os IDs), funil de conversão e painel de vendas por segmento.
- **Atendimento**: central de ajuda pesquisável, chat e SLA de resposta.
- **Feature flags** para lançar segmentos aos poucos.

---

## Etapa 1 implementada (25/12/2026) — plataforma funcionando sem pagamento

**Modo "loja sem pagamento"** (`CHECKOUT_ACCESS_MODE=paused`, sem `EDITORIAL_ONLY`):
- Catálogo, busca, categorias, conta, endereços, favoritos e carrinho funcionam normalmente.
- O carrinho fica salvo na conta (sincronização já existente) e a página do produto mostra só "Adicionar ao carrinho".
- O checkout explica que o pagamento está em ativação e leva a entrar na conta para guardar o carrinho. A API de checkout continua recusando pedidos.
- Pix e parcelas não são anunciados enquanto não houver meio de pagamento.

**Design** (menos "cara de IA"):
- Preço com um único indicador de desconto, sem "-50%" repetido em três lugares.
- Cartão de produto mais sóbrio: sem fita colorida, selos neutros e sem pulo no hover.
- "Maiores descontos" sem gradiente, sem itálico e sem barra de progresso.
- Home da loja em largura total. A lateral de departamentos fica só na seleção de parceiros e na vitrine editorial.

**Robustez:**
- Limite de requisições em `/api/busca`, `/api/catalogo/sugestoes` e `/api/produtos`. Ele barra abuso, mas não derruba a página se o Redis falhar.
- `/api/produtos` busca direto por id ou slug (até 50 itens válidos) e devolve só os dados do cartão. Antes carregava o catálogo e perdia favoritos fora da primeira página.
- `/api/saude` para monitores externos: 200 quando o banco responde, 503 quando não, sem expor segredos.
- O build pré-gera 120 páginas de produto, e não 500. As demais são geradas sob demanda, com cache.
- O catálogo continua funcionando mesmo antes da migração `0080`.

**Para ligar a loja no ar (em vez da vitrine editorial):**
1. Cadastrar os dados da empresa na Vercel.
2. Aplicar as migrações e o catálogo no Supabase.
3. Remover `EDITORIAL_ONLY` e manter `CHECKOUT_ACCESS_MODE=paused` até o Mercado Pago PJ ficar pronto.

## Etapa 2 implementada — catálogo e página de produto

- **Imagens honestas:**
  - Os produtos próprios de exemplo deixaram de usar fotos de banco de imagem que não mostravam o produto (bolo em "Confeitaria", pessoas aleatórias no "ENEM"). Isso vale para o `seed.ts` e para o `seed.sql`.
  - O Unsplash saiu das origens de imagem permitidas.
  - Fotos reais continuam valendo para os produtos de parceiros e para o que for cadastrado no admin.
- **Capa gerada redesenhada:** cor sólida, tipo do produto, filete e título, no estilo das capas dos e-books. Sem gradiente e sem círculos decorativos.
- **Página de produto:** galeria quadrada em fundo branco e fixa no desktop. A ordem do conteúdo ficou descrição → ficha técnica → perguntas → avaliações → relacionados.
- **Filtros:**
  - Opções sem produto ficam ocultas.
  - Atributos aparecem agrupados por nome (Cor → Azul, Preto).
  - Os filtros ativos aparecem como chips removíveis, com "Limpar filtros".
- **Limpeza:** 11 componentes sem uso removidos, entre eles depoimentos fictícios, uma newsletter que não salvava nada e uma contagem regressiva falsa.
- **Acessibilidade:** o link duplicado da imagem no cartão ficou oculto para leitores de tela (o título já é o link).

## Etapa 3 implementada: operação

- **Lista "avise-me":** antes o site prometia avisar quando as compras abrissem, mas não guardava nada.
  - Agora carrinho, checkout e página de produto têm um campo de e-mail.
  - Migração `0081_launch_waitlist.sql`: guarda só e-mail, origem e data, com RLS e sem acesso direto à tabela.
  - Inscrever o mesmo e-mail de novo não duplica nem revela se ele já estava na lista.
  - Limite de 5 tentativas por minuto e campo isca contra robôs.
  - O painel `/admin/avise-me` lista os inscritos e exporta CSV, protegido contra fórmulas de planilha.
- **Rotinas frequentes:** `scripts/enable-frequent-crons.sql` agenda pelo Supabase (pg_cron + pg_net), com o segredo guardado no Vault:
  - pagamentos e pedidos a cada 5–15 minutos;
  - medição e saúde da operação de hora em hora.
  - Na Vercel Hobby elas rodam só uma vez por dia.
- **Teste de carga:** `scripts/carga-catalogo.k6.js`, só leitura, contra a URL informada.
  - Medição local (build de produção, 4 núcleos, 50 acessos simultâneos, 3.000 requisições): 140 req/s e nenhum erro 5xx.
  - p95: home 400 ms, produto 361 ms, busca 257 ms, listagens 695 ms.
  - Na Vercel cada função escala sozinha. As listagens são as páginas mais pesadas e a primeira candidata a cache se o tráfego crescer.
- **E-mail e alertas:** o e-mail de pedido (Resend) e o Sentry já existem. Basta cadastrar `RESEND_API_KEY`/remetente e `SENTRY_DSN`, depois criar no Sentry um alerta para "novo erro" e "pico de erros".
  - `scripts/check-email-dns.mjs` confere SPF/DKIM do domínio.
  - `/api/saude` pode ser cadastrado no UptimeRobot ou no Better Stack (a cada 1 minuto).

## Etapa 4 implementada: marketplace, primeira fase

**Fluxo:**
1. A pessoa cadastra a loja em `/vender`, com CPF ou CNPJ validado, contato e cidade.
2. O admin aprova, recusa ou suspende em `/admin/vendedores`. Recusar e suspender exigem motivo, que o vendedor vê no painel e recebe por e-mail (Resend).
3. O vendedor aprovado cadastra produtos em `/vendedor`, com foto enviada e reprocessada pelo servidor.
4. Todo produto novo ou editado entra na fila de revisão. Só aparece na loja e na busca depois de aprovado.
5. A loja pública fica em `/loja/[endereço]`, e a página do produto mostra "Vendido por".

**Segurança (migração `0082_marketplace_sellers.sql`):**
- A tabela de vendedores não é acessível direto; tudo passa por funções com checagem de dono ou de admin.
- Um gatilho impede publicar produto de vendedor sem aprovação, mesmo com um `update` direto.
- Suspender ou recusar uma loja tira todos os produtos dela do ar.
- Mudanças em lojas ficam no `audit_log`.
- CPF, CNPJ e telefone ficam visíveis só para o admin.

**Testes:**
- `scripts/db-local/` aplica as 82 migrações num Postgres 16 local e simula vendedor, outro usuário e admin: tentativa de publicar sem aprovação, de editar produto alheio, de ler dados de vendedores e de moderar sem ser admin. Todas são barradas.
- 5 novos testes unitários: CNPJ, CPF e regras do formulário.

**Valores a definir pelo dono:**
- Comissão padrão de 12% (`commission_bps = 1200`), ajustável por loja no banco. A página pública diz só que a comissão é informada na aprovação.
- Os produtos de vendedor aceitam os tipos físico, e-book e curso.

**Fica para a fase 2 (depende do Mercado Pago):**
- Pedido dividido por vendedor e repasse automático via split de pagamento do Mercado Pago.
- Entrega de produto digital do vendedor (área do aluno/arquivo).
- Frete por vendedor, painel de vendas e saldo, e avaliação da loja.
- O campo `products.seller_id` já permite agrupar itens de pedido por vendedor.

### Próximas etapas
- **Etapa 3:** rotinas frequentes via `pg_cron`, e-mail transacional, alertas do Sentry e teste de carga com k6.
- **Etapa 4:** estrutura de marketplace: vendedores, painel do vendedor, pedido dividido e moderação.

## Ordem sugerida

| Semana | Entregas |
| --- | --- |
| 1 | P0 itens 1–6: dados da empresa, migrações conferidas, rotinas frequentes, Sentry, e-mail, domínio. Depois, o Mercado Pago com as chaves |
| 2 | Backups/PITR, Redis obrigatório, limite de requisições na busca, WAF, staging separado, teste de carga inicial |
| 3–4 | Tags de afiliado, Melhor Envio, NF-e, GA4/Meta. Abertura para o público como **loja única** |
| 5–10 | Marketplace: vendedores, KYC, painel do vendedor, pedido dividido, split e comissão, moderação |
| Contínuo | Busca dedicada quando o catálogo crescer, réplica de leitura, pentest, reputação e disputas |
