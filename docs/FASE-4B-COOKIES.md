# Preferências de cookies e privacidade

Aplique `0025_cookie_consents.sql`. Visitantes podem manter apenas os cookies necessários, aceitar os opcionais ou escolher métricas e marketing separadamente. A permissão pode ser retirada em **Gerenciar cookies**, no rodapé. A decisão local expira em 180 dias e é solicitada novamente se a versão do aviso mudar.

Quando há Supabase configurado, o registro em `cookie_consents` guarda a escolha, a versão, a data, o identificador aleatório do navegador e o usuário, quando autenticado. A rota não grava IP nem agente do navegador na tabela. A loja aplica a retirada da permissão no navegador imediatamente. Se o registro falhar, a interface permite tentar gravar a decisão novamente.

O código atual não carrega tags de métricas ou marketing. Se uma tag for integrada, ela deve exigir a categoria ativa e interromper a coleta após a revogação. A política disponível é um texto em revisão. Após confirmar o encarregado, preencha `NEXT_PUBLIC_PRIVACY_OFFICER_NAME` e `NEXT_PUBLIC_PRIVACY_OFFICER_EMAIL` com os dados autorizados.

[Guia da ANPD para cookies](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais)
