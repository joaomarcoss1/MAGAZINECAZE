# Marca d'água em PDFs vendidos

Aplique `0027_pdf_watermarks.sql`. Envie os PDFs originais, com extensão `.pdf`, ao bucket privado `digital` e use o caminho do objeto no produto. Links externos diretos para PDFs devem ser substituídos pelo caminho no bucket.

A loja identifica cada página com nome do comprador, e-mail e CPF parcialmente oculto. A cópia é criada na primeira entrega e fica em um bucket privado por pedido, produto e versão do original. A autorização e o limite de acessos são conferidos antes de cada redirecionamento. Os links expiram em dois minutos. A exclusão revisada da conta também remove as cópias personalizadas.

A geração aceita arquivos de até 20 MiB. PDFs protegidos por senha devem ser substituídos por originais adequados à edição. Arquivos que falham na geração ficam indisponíveis para download até a correção do original.
