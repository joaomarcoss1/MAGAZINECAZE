# Fila fiscal e Focus NFe em homologação

Aplique a migração `0028_fiscal_homologation.sql`. Pagamentos aprovados abrem um caso fiscal. Reembolsos integrais registram uma pendência de revisão, inclusive para pedidos anteriores à migração que forem reembolsados depois dela. A área **Admin → Fiscal** mostra os casos recentes.

Configure `FOCUS_NFE_HOMOLOG_TOKEN` e `FOCUS_NFE_HOMOLOG_CNPJ` com a conta de testes. Um administrador ou usuário financeiro pode encaminhar um JSON fiscal preparado pelo contador, usando dados de teste. Selecione NF-e, NFS-e municipal ou NFS-e Nacional conforme o ambiente da conta. Configure `GET /api/cron/processar-fiscal` a cada cinco minutos com o mesmo `CRON_SECRET` dos demais processos.

O worker consulta a referência antes de reenviar e usa exclusivamente o domínio de homologação. Documentos autorizados em teste ficam no painel. Um reembolso impede novas submissões para o pedido; documentos já enviados podem ser consultados para revisão.

A migração `0061_fiscal_cancellation_sandbox.sql` habilita o cancelamento de documentos autorizados em homologação. Na fila fiscal, informe a justificativa e confirme a solicitação. O worker consulta a referência antes de enviar o cancelamento. Se o envio ficar sem resposta, os próximos ciclos consultam o provedor até confirmar o estado ou indicar que o financeiro precisa revisar o caso.

Para emissão real ainda são necessários os parâmetros tributários por produto e operação, credenciais de produção e aprovação do contador. O cancelamento fiscal efetivo depende das regras de cada operação. [Publicação de PDF e XML oficiais](FASE-4F-NOTAS.md)

## Emissão assistida em produção

Aplique `0075_fiscal_environments.sql`. Só configure `FOCUS_NFE_MODE=production` na implantação produtiva quando o responsável fiscal tiver aprovado a integração. Use `FOCUS_NFE_PRODUCTION_TOKEN` e `FOCUS_NFE_PRODUCTION_CNPJ`. O CNPJ precisa coincidir com a identificação da empresa na configuração da loja. A validação do ambiente acusa credenciais faltantes quando a emissão de produção é selecionada ou quando a dupla de homologação é preenchida parcialmente.

Na área **Fiscal**, revise o JSON com o contador e confirme a emissão. O servidor confere o emitente, o CPF do destinatário e o estado do pedido. Cada ambiente tem sua própria fila e protocolo. Se o envio ficar sem resposta, o worker consulta a mesma referência até confirmar o estado ou pedir revisão. [Ambientes da Focus NFe](https://doc.focusnfe.com.br/reference/ambiente)

Após autorização, publique os arquivos oficiais pelo [portal de notas](FASE-4F-NOTAS.md). A execução de teste usa respostas simuladas e deixa a emissão real como evidência de lançamento.

[Referências na Focus NFe](https://doc.focusnfe.com.br/reference/referencia) · [NF-e](https://doc.focusnfe.com.br/reference/emitir_nfe) · [NFS-e municipal](https://doc.focusnfe.com.br/reference/emitir_nfse) · [NFS-e Nacional](https://doc.focusnfe.com.br/reference/emitir_dps_nacional)

## Cancelamento assistido de NF-e após reembolso

Aplique 0076_fiscal_refund_cancellation.sql. Depois do reembolso integral, o Financeiro pode revisar uma NF-e autorizada em produção com o contador. Confirme a elegibilidade do cancelamento, incluindo o prazo aplicável e se houve circulação de mercadoria. Registre a justificativa e confirme o envio em **Admin → Fiscal**. O reembolso coloca o caso em revisão fiscal.

A fila confere emitente, referência e reembolso antes do envio. Se a resposta for incerta, o worker consulta a mesma referência e encaminha a pendência para conferência se o estado continuar indefinido. NFS-e municipal, NFS-e Nacional e operações que exigem outro tratamento seguem o procedimento do contador. [Cancelamento de NF-e na Focus NFe](https://doc.focusnfe.com.br/reference/cancelar_nfe)

## Catálogo para o contador

Em **Admin → Fiscal**, selecione **Exportar catálogo para revisão fiscal**. O arquivo inclui produtos, SKUs de variações e NCM já cadastrado. Abra SKU e NCM como texto para conservar eventuais zeros à esquerda. Preencha as colunas de revisão por operação e UF conforme a orientação do contador. Os campos de revisão ficam em branco e o arquivo serve para conferência. Os parâmetros aprovados são usados na preparação do documento no fluxo de emissão assistida. A métrica fiscal.catalog_export_ms mede a duração e o resultado da exportação.
