# Mercado Pago em produção

A loja cobra pelo Mercado Pago:

- **Pix** com QR Code e "copia e cola" na página do pedido.
- **Cartão** pelo Checkout Pro (página segura do Mercado Pago) ou, opcionalmente, pelo formulário de cartão dentro da loja.
- **Webhook** em `/api/webhooks/mercadopago`: confere a assinatura, consulta o pagamento na API e só então marca o pedido como pago.
- **Reembolso** pelo painel (`/admin/pedidos`).
- **Conciliação** em `/api/cron/reconciliar-pedidos`: cobre avisos perdidos e cancela Pix vencido.

## 1. No Mercado Pago

1. Use uma conta **vendedor** com o CPF ou CNPJ da loja e a identidade validada.
2. Em **Suas integrações → Criar aplicação**, crie uma aplicação do tipo "Pagamentos online" com Checkout Pro / Checkout API.
3. Em **Credenciais de produção**, copie:
   - o **Access Token** (`APP_USR-...`), que vai em `MERCADOPAGO_ACCESS_TOKEN`;
   - a **Public Key** (`APP_USR-...`), que vai em `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`. É opcional; ative o cartão dentro da loja só depois de testar.
4. Em **Webhooks → Configurar notificações**, modo **produção**:
   - URL: `https://magazinecaze.vercel.app/api/webhooks/mercadopago` (ou o seu domínio);
   - evento: **Pagamentos**;
   - copie a **assinatura secreta**, que vai em `MERCADOPAGO_WEBHOOK_SECRET`.
5. Pix: cadastre uma **chave Pix** na conta do Mercado Pago. Sem ela, o Pix é recusado.
6. Parcelamento: se quiser parcelas sem juros, configure em **Seu negócio → Custos → Parcelamento**. Depois ajuste `NEXT_PUBLIC_CARD_INTEREST_FREE_LIMIT` com o mesmo número; com `1`, a loja não anuncia "sem juros".

## 2. Na Vercel (Settings → Environment Variables → Production)

Para o build passar, todas estas são obrigatórias:

| Variável | Onde pegar |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | URL pública, ex. `https://magazinecaze.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (service_role, secreta) |
| `MERCADOPAGO_ACCESS_TOKEN` | Mercado Pago → Credenciais de produção |
| `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago → Webhooks → assinatura secreta |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare → Turnstile → adicionar site (gratuito) |
| `TURNSTILE_SECRET_KEY` | Cloudflare → Turnstile |
| `UPSTASH_REDIS_REST_URL` | Upstash → Redis → criar banco (gratuito) → REST API |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash → Redis → REST API |
| `NEXT_PUBLIC_COMPANY_LEGAL_NAME` | Razão social ou nome do titular |
| `NEXT_PUBLIC_COMPANY_CNPJ` | CNPJ (14 dígitos) |
| `NEXT_PUBLIC_COMPANY_ADDRESS` | Endereço comercial |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | E-mail de atendimento |

Recomendadas:

| Variável | Para quê |
| --- | --- |
| `CRON_SECRET` | Senha dos agendamentos. A Vercel envia sozinha nos crons do `vercel.json`. Gere com `openssl rand -hex 32` |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | WhatsApp do atendimento, no formato `5585999999999` |
| `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY` | Cartão dentro da loja, em vez de redirecionar ao Mercado Pago |
| `NEXT_PUBLIC_CARD_MAX_INSTALLMENTS` / `NEXT_PUBLIC_CARD_INTEREST_FREE_LIMIT` | Parcelas máximas e parcelas sem juros |
| `RESEND_API_KEY` / `ORDER_EMAIL_FROM` | E-mails de pedido (confirmação, Pix, rastreio) |

## 3. Agendamentos

O `vercel.json` roda a conciliação **uma vez por dia**, limite do plano gratuito da Vercel. O recomendado é **a cada 10 minutos**. Para isso, há duas opções:

- **Plano Pro da Vercel:** troque o `schedule` para `*/10 * * * *`.
- **Grátis:** crie um job em cron-job.org que faça `GET https://SEU-SITE/api/cron/reconciliar-pedidos` a cada 10 minutos, com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.

Os avisos por e-mail ou WhatsApp (`/api/cron/notificar-pedidos`) usam o mesmo esquema, depois que o Resend estiver configurado.

## 4. Teste antes de vender

1. Use as **credenciais de teste** do Mercado Pago num ambiente de preview e faça uma compra com Pix e outra com cartão de teste.
2. Confira se o pedido muda para "Pago" sozinho (webhook) e se o acesso digital é liberado.
3. Faça um reembolso pelo painel e confira no Mercado Pago.
4. Troque para as credenciais de produção e faça uma compra real de valor baixo.
