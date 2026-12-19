# Meus dados e exclusão da conta

Aplique a migração `0026_privacy_requests.sql`. O titular autenticado pode baixar em **Minha conta → Meus dados** um JSON com cadastro, pedidos, carrinho, preferências identificadas e solicitações. O arquivo contém dados pessoais e não usa cache. A consulta de compras feitas como visitante usa as mesmas exigências de e-mail confirmado aplicadas aos produtos digitais.

Uma solicitação de exclusão cria um protocolo para análise em **Admin → Privacidade**. Habilite a execução com `PRIVACY_ACCOUNT_DELETION_ENABLED=1` somente após a revisão de retenção pela empresa. O responsável confere quais documentos precisam ser guardados no sistema fiscal e autoriza a exclusão. Pedidos pendentes, entregas abertas e solicitações em andamento impedem a execução.

Ao processar, o banco retira dados de identificação dos pedidos operacionais e preserva o registro financeiro. O processo remove o cadastro de acesso no Supabase, o carrinho, os acessos digitais e os registros de download associados. O protocolo conserva a data e o responsável pela revisão. Se a remoção no Supabase Auth falhar, o mesmo protocolo pode ser retomado. As cópias fiscais, os backups e os dados nos provedores externos seguem os procedimentos de retenção aprovados pela empresa.

[Direitos do titular segundo a ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares)
