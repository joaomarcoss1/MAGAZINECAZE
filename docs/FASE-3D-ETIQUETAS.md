# Emissão de etiquetas do Melhor Envio

1. Aplique `0019_order_shipping_labels.sql`.
2. Mantenha a configuração de cotação, use `MELHOR_ENVIO_SANDBOX=1` para homologar e habilite `MELHOR_ENVIO_LABELS=1`.
3. Configure `MELHOR_ENVIO_LABEL_SENDER` como JSON com os dados reais do remetente. Inclua `name`, `email`, `phone`, `company_document` (CNPJ), `state_register` (IE), `address`, `number`, `district`, `city`, `state_abbr` e `postal_code`. Use dígitos no telefone, CNPJ e CEP. O CEP deve ser o da cotação. `complement` e `economic_activity_code` (CNAE) são opcionais no aplicativo, conforme o serviço.
4. Use um token com os escopos de cotação, leitura e gravação do carrinho, leitura de pedidos, geração e impressão do Melhor Envio.

## Operação

1. Abra **Admin → Pedidos**, inicie a separação de um pedido físico pago e abra **Etiqueta do Melhor Envio**.
2. Informe a chave de 44 dígitos de uma NF-e emitida para o pedido e o ID de agência, se o serviço exigir. Clique em **Adicionar ao carrinho do Melhor Envio**.
3. Abra o Melhor Envio, confira o valor e pague a etiqueta no carrinho do provedor.
4. De volta ao painel da loja, clique em **Consultar, gerar ou imprimir**. Consulte novamente depois da geração para abrir o link privado. O rastreio é registrado quando o Melhor Envio o disponibiliza. O fluxo manual de postagem continua no painel de pedidos.

A integração cobre envios comerciais com NF-e já emitida. Serviços que exigem uma etiqueta por volume, como Correios, J&T e Loggi, devem ser preparados no provedor quando a cotação retornar vários volumes. A Azul Cargo deve ser contratada diretamente com a transportadora. Acompanhe o cancelamento ou a validade de cada etiqueta no Melhor Envio.

Se a inclusão no carrinho ficar sem confirmação, procure o envio no provedor pela identificação do pedido. O painel permite vincular o identificador retornado se a etiqueta estiver marcada com o mesmo pedido. Se o provedor confirmar que não criou a etiqueta, a reserva pode ser liberada no painel para uma nova tentativa. Pedidos antigos sem origem e ambiente gravados pressupõem que a configuração da cotação original foi mantida.

O webhook de rastreamento e as notificações das mudanças automáticas ficam para a etapa seguinte.

[Documentação de compra de fretes](https://docs.melhorenvio.com.br/docs/compra-de-fretes) · [Geração e impressão](https://docs.melhorenvio.com.br/docs/geracao-e-impressao-de-etiquetas-de-envio)
