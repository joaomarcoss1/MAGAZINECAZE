# Ambientes e migrações

| Ambiente | Supabase | Pagamentos | Uso |
| --- | --- | --- | --- |
| Development | CLI local com Docker | Simulado, sem credenciais do Mercado Pago | Desenvolvimento, testes e dados fictícios |
| Staging | Projeto Supabase separado | Credenciais de teste e endpoint de webhook do ambiente | Homologação de migrações e integrações |
| Production | Projeto Supabase exclusivo | Credenciais de produção e webhook próprio | Vendas reais |

## Desenvolvimento e testes

Com Node 24, Docker em execução e Supabase CLI 2.76.8 no PATH:

```sh
npm ci
supabase start
supabase status
```

Copie .env.example para .env.local. Use a URL local, a chave anon e a chave service_role que a CLI listar. Deixe o Mercado Pago vazio para simulação. O comando supabase db reset recria o banco **local**, aplica migrações e importa o seed. Ele apaga alterações feitas no banco local.

```sh
npm run test:coverage
npm run lint
npm run build
npx tsc --noEmit
npx playwright install chromium
npm run test:e2e
```

Para testar no navegador com Supabase, exporte também as três variáveis localmente no shell que roda Playwright. Assim o teste pode confirmar que o pagamento gravou o acesso digital. Para rodar o teste inteiramente em memória, remova a configuração Supabase do shell e use um build que não carregue um .env.local com credenciais.

## Conferir staging

Use `APP_ENV=staging` em Preview na Vercel ou no host de homologação. Prepare um projeto Supabase separado, credenciais de teste do Mercado Pago, Turnstile e Redis. Use os tokens de homologação nas integrações de frete e fiscal. Com as variáveis de staging carregadas no shell, rode `npm run check:staging`. O comando identifica variáveis ausentes ou incompatíveis. Confirme as contas e credenciais de teste nos painéis de cada provedor.

Quando `APP_ENV` já está definido no shell, o comando exige que corresponda ao ambiente verificado. Na Vercel, `APP_ENV=production` exige um deployment produtivo e `APP_ENV=staging` é rejeitado em produção.

Informe as origens HTTPS da loja e do Supabase em staging e produção. Use somente o esquema, o domínio e, quando necessário, a porta. As URLs precisam apontar para serviços acessíveis pelo ambiente do deploy.

Para revisar catálogo e conta antes de ligar o Mercado Pago, use `APP_ENV=staging` e `CHECKOUT_ACCESS_MODE=paused`. Nesse caso, deixe vazios o token e o segredo do webhook. O banco e as proteções web continuam obrigatórios e a rota de pagamento simulado fica desativada. Quando o gateway de teste estiver disponível, configure as duas credenciais e habilite compras em staging para concluir a homologação.

Para publicar apenas a vitrine em produção, use `CHECKOUT_ACCESS_MODE=paused` e omita as duas credenciais de pagamento. Esse modo continua exigindo banco, proteções web e dados da empresa. A página de checkout informa a pausa e os feeds de compra ficam vazios. Para abrir vendas, conclua as verificações de gateway, webhook e piloto do checklist.

O Preview da Vercel com compras pausadas e banco ausente pode exibir a seleção externa enquanto o Turnstile é configurado. A integração do Upstash pelo Marketplace fornece `KV_REST_API_URL` e `KV_REST_API_TOKEN`. O par explícito `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` tem precedência quando configurado. Staging e produção continuam exigindo Turnstile e Redis.

As páginas de staging e preview enviam X-Robots-Tag com noindex. O robots.txt desses ambientes omite o sitemap. Para restringir acesso ao ambiente, use a proteção de deployment ou autenticação conforme a configuração da operação. [Diretiva noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

Ao habilitar notificações de pedidos ou recuperação de carrinhos por WhatsApp, `check:staging` e `check:production` conferem a conexão com base nas variáveis preenchidas e exigem os nomes dos templates do fluxo habilitado. A aprovação dos templates e a entrega das mensagens são verificadas na homologação do provedor.

Quando GA4 ou Meta Conversions API estiverem habilitados, esses comandos também verificam os IDs, os tokens e os segredos de pseudonimização no servidor. Use integrações de teste e confirme o recebimento dos eventos no painel do provedor. [GA4](FASE-9F-GA4.md) · [Meta](FASE-9H-META.md)

A sondagem HTTP pode conferir o commit do build. Na integração Git da Vercel, use `VERCEL_GIT_COMMIT_SHA`. Em outro pipeline, defina `APP_RELEASE_SHA` com o SHA completo antes do build. O valor aparece no cabeçalho `X-MagazineCaze-Revision` quando configurado.

## Promover migrações

1. Adicione uma migração numerada e teste a sequência completa no banco local com supabase db reset.
2. Num checkout isolado, confira a referência do projeto de staging, rode supabase link --project-ref <ref-staging> e supabase db push --dry-run. Revise a lista e aplique com supabase db push. Valide o checkout com as credenciais de teste no deploy de staging.
3. Após a revisão dessa mesma revisão Git e da migração em staging, confirme o backup de produção. Use outro checkout, vincule <ref-production> e revise supabase db push --dry-run antes de aplicar com supabase db push. Preserve migrações já aplicadas. Em caso de correção, crie uma migração subsequente.
4. Defina as variáveis do .env.example separadamente em cada ambiente. Configure o webhook e as URLs de retorno com o domínio do ambiente. O catálogo de exemplo fica restrito aos testes, por isso execute db push sem --include-seed em produção.

## Checks obrigatórios no GitHub

Quando o Playwright gera rastros ou relatórios de uma falha, eles ficam disponíveis nos artefatos da execução por sete dias. Procure `playwright-demo`, `playwright-chromium` ou `playwright-webkit` na página da execução. Uma nova revisão cancela a execução anterior do mesmo workflow para o mesmo pull request ou ref.

Depois de aprovar a introdução do CI, em Settings → Rules → Rulesets, proteja a branch padrão e exija pull request com os checks “Lint, types, unitários e checkout demo”, “Checkout com Supabase local” e “Checkout e consentimento no WebKit móvel”. Chromium e WebKit usam bancos locais efêmeros separados no CI. Confirme a regra em um PR de teste.
