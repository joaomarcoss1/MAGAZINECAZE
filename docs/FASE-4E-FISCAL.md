# Fila fiscal e Focus NFe em homologação

Aplique a migração `0028_fiscal_homologation.sql`. Pagamentos aprovados abrem um caso fiscal. Reembolsos integrais registram uma pendência de revisão, inclusive para pedidos anteriores à migração que forem reembolsados depois dela. A área **Admin → Fiscal** mostra os casos recentes.

Configure `FOCUS_NFE_HOMOLOG_TOKEN` e `FOCUS_NFE_HOMOLOG_CNPJ` com a conta de testes. Um administrador ou usuário financeiro pode encaminhar um JSON fiscal preparado pelo contador, usando dados de teste. Selecione NF-e, NFS-e municipal ou NFS-e Nacional conforme o ambiente da conta. Configure `GET /api/cron/processar-fiscal` a cada cinco minutos com o mesmo `CRON_SECRET` dos demais processos.

O worker consulta a referência antes de reenviar e usa exclusivamente o domínio de homologação. Documentos autorizados em teste ficam no painel. Um reembolso impede novas submissões para o pedido; documentos já enviados podem ser consultados para revisão.

A migração `0061_fiscal_cancellation_sandbox.sql` habilita o cancelamento de documentos autorizados em homologação. Na fila fiscal, informe a justificativa e confirme a solicitação. O worker consulta a referência antes de enviar o cancelamento. Se o envio ficar sem resposta, os próximos ciclos consultam o provedor até confirmar o estado ou indicar que o financeiro precisa revisar o caso.

Para emissão real ainda são necessários os parâmetros tributários por produto e operação, credenciais de produção e aprovação do contador. O cancelamento fiscal efetivo depende das regras de cada operação. [Publicação de PDF e XML oficiais](FASE-4F-NOTAS.md)

[Referências na Focus NFe](https://doc.focusnfe.com.br/reference/referencia) · [NF-e](https://doc.focusnfe.com.br/reference/emitir_nfe) · [NFS-e municipal](https://doc.focusnfe.com.br/reference/emitir_nfse) · [NFS-e Nacional](https://doc.focusnfe.com.br/reference/emitir_dps_nacional)
