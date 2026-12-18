# Área do aluno

A Magazine Cazé adota uma área própria para manter a compra, o acesso e o progresso vinculados ao mesmo pedido. Uma plataforma pronta pode reduzir o trabalho de hospedagem e administração de conteúdo, mas exigiria sincronizar a concessão e a revogação de acessos com os pagamentos atuais. A área própria preserva o checkout, com a manutenção de aulas e fluxo de aprendizagem sob responsabilidade da loja.

Aplique `0030_course_content.sql`. Cadastre o curso ou preparatório em **Admin → Produtos** e abra **Gerenciar módulos e aulas**. A ordenação usa a posição informada. As aulas podem ter texto, vídeo ou ambos. Publique cada aula quando estiver pronta.

O comprador entra por **Minha conta → Meus produtos**. Somente aulas publicadas aparecem. O progresso é registrado por acesso concedido. O reembolso retira o acesso e o progresso associado, e cursos sem aulas publicadas continuam usando o caminho de entrega já cadastrado.

Para vídeos, configure `BUNNY_STREAM_LIBRARY_ID` e `BUNNY_STREAM_EMBED_KEY`. No Bunny Stream, habilite a autenticação do iframe, informe os domínios da loja permitidos e configure a proteção de reprodução disponível na biblioteca. O aplicativo gera uma URL assinada por 15 minutos no servidor. Ative e teste a proteção dos arquivos ou DRM no provedor antes de publicar vídeos comerciais.

[Autenticação dos vídeos Bunny Stream](https://docs.bunny.net/stream/token-authentication) · [Segurança de vídeo](https://docs.bunny.net/stream/security)
