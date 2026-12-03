# Notas fiscais em Minha conta

Aplique `0029_customer_invoices.sql`. Em **Admin → Pedidos → Notas fiscais**, selecione o modelo, informe o número e anexe o PDF e o XML oficiais da nota já emitida. Confira que ambos são da mesma nota e do mesmo pedido. O XML precisa trazer o CPF do destinatário ou tomador do pedido. A publicação aceita até 2,5 MB somando os dois arquivos.

Os arquivos ficam num bucket privado. O titular autenticado pode baixá-los em **Minha conta → Notas fiscais**. A fila de e-mail envia um aviso por documento com o link para esta área. O mesmo par de arquivos pode ser reenviado em caso de falha de rede durante o envio.

Este fluxo publica documentos já emitidos. A emissão e o cancelamento fiscal em produção seguem a configuração contábil e a homologação do provedor.
