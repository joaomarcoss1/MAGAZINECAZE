# Notas fiscais em Minha conta

Aplique `0029_customer_invoices.sql`. Em **Admin → Pedidos → Notas fiscais**, selecione o modelo, informe o número e anexe o PDF e o XML oficiais da nota já emitida. Confira que ambos são da mesma nota e do mesmo pedido. O XML precisa trazer o CPF do destinatário ou tomador do pedido. A publicação aceita até 2,5 MB somando os dois arquivos.

Os arquivos ficam num bucket privado. O titular autenticado pode baixá-los em **Minha conta → Notas fiscais**. A fila de e-mail envia um aviso por documento com o link para esta área. O mesmo par de arquivos pode ser reenviado em caso de falha de rede durante o envio.

Este fluxo publica documentos já emitidos. A emissão e o cancelamento fiscal em produção seguem a configuração contábil e a homologação do provedor.

Para NF-e autorizada pela integração fiscal de produção, o Financeiro pode usar **Importar e publicar NF-e** no mesmo pedido. Confira o número, confirme a publicação e envie o formulário. O sistema confere a autorização, o emitente, a chave, o número e o CPF do pedido no XML. Se a consulta falhar ou faltar algum arquivo, o Financeiro pode verificar o documento no provedor e usar o envio manual.

As NF-e importadas com a migração 0077_customer_invoice_status.sql ficam vinculadas ao registro fiscal. Quando o cancelamento for confirmado, o portal informa o estado e conserva os arquivos originais. Para vincular uma NF-e autorizada publicada antes dessa migração, use a importação novamente no mesmo pedido. A vinculação reaproveita arquivos idênticos.
