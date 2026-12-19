# Conta do cliente · novos métodos de login

## Link por e-mail e recuperação de senha

No Supabase Auth, configure o endereço do ambiente como **Site URL** e autorize `/auth/email` na lista de Redirect URLs, usando a URL HTTPS completa do ambiente. Configure o SMTP do ambiente e aplique os modelos de `supabase/templates/magic-link.html` e `supabase/templates/recovery.html`. Os modelos apontam para o site da loja e usam tokens de uso único. No Supabase local, os modelos estão registrados em `supabase/config.toml`.

O link por e-mail atende contas existentes. Após abrir o e-mail, o cliente confirma o acesso na loja. Para recuperar a senha, ele confirma o link, define a nova senha e entra de novo. O navegador tem dez minutos após a confirmação para concluir a troca.

## Google

Configure uma credencial OAuth Web no Google Cloud, autorize o callback do Supabase mostrado no painel e ative o provedor Google no projeto. Cadastre também o callback HTTPS da loja `/auth/callback` nas Redirect URLs do Supabase. Ative `AUTH_GOOGLE_ENABLED=1` no ambiente quando a integração estiver pronta para teste. O botão usa o fluxo Supabase PKCE e respeita o caminho de retorno local.

[Modelos de e-mail do Supabase](https://supabase.com/docs/guides/auth/auth-email-templates) · [Login por e-mail](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Login com Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
