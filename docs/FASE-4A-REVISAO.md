# Fase 4 — Revisão fiscal e jurídica

## Configuração da loja

- [ ] Confirmar razão social, CNPJ, endereço e e-mail de atendimento. Preencher `NEXT_PUBLIC_COMPANY_LEGAL_NAME`, `NEXT_PUBLIC_COMPANY_CNPJ`, `NEXT_PUBLIC_COMPANY_ADDRESS` e `NEXT_PUBLIC_SUPPORT_EMAIL`. O WhatsApp é opcional em `NEXT_PUBLIC_SUPPORT_WHATSAPP`.
- [ ] Conferir a identificação no rodapé e revisar o resumo da compra com Pix, cartão, frete e cupom.
- [ ] Aplicar a migração `0024_order_cancellations.sql` e revisar a abertura, a confirmação e o reembolso de solicitações. O cancelamento pelo site está disponível para pedidos pagos sem postagem registrada. Para pedidos físicos entregues, o fluxo oferece troca ou devolução. O atendimento permanece acessível para demais casos.

## Advogado

- [ ] Revisar os textos de termos de uso, privacidade e trocas. As páginas exibem uma indicação de revisão.
- [ ] Conferir o prazo, o meio de exercício, a confirmação de recebimento e a comunicação de cancelamento ao meio de pagamento.
- [ ] Revisar exigências de embalagem, frete reverso, entregas digitais, reembolsos parciais e pedidos com fornecedores.
- [ ] Validar bases legais, aviso de cookies, direitos dos titulares, encarregado e regras de retenção por categoria de dado.
- [ ] Aprovar a versão final dos textos antes de apresentá-los como políticas definitivas.

## Contador

- [ ] Confirmar o emitente, o certificado, as inscrições, o regime e os ambientes de homologação.
- [ ] Definir o documento fiscal aplicável a cada tipo de produto e como tratar pedidos mistos, kits e dropshipping.
- [ ] Entregar NCM e CFOP por operação, códigos de serviço por município, campos fiscais, bases e alíquotas aplicáveis.
- [ ] Confirmar o padrão municipal ou nacional de NFS-e, além das regras para cancelamento e devolução fiscal.
- [ ] Definir os responsáveis pela emissão e guarda, bem como a retenção fiscal antes da exclusão ou anonimização de dados.

A emissão real exige os dados acima e homologação do provedor. [Decreto do comércio eletrônico](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm) · [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) · [NF-e na Focus NFe](https://doc.focusnfe.com.br/docs/operacoes-disponiveis-na-api) · [NFS-e na Focus NFe](https://doc.focusnfe.com.br/docs/nfse-operacoes-disponiveis-na-api)
