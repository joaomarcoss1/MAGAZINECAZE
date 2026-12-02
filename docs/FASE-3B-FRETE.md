# Fase 3B — Cotação de frete

A loja consulta o Melhor Envio por CEP no produto, no carrinho e no checkout para itens físicos. Preço, transportadora e prazo em dias úteis vêm dos serviços disponíveis para o CEP e a embalagem. No checkout, a loja confirma a opção selecionada com a cotação do servidor e grava o serviço e o valor na mesma transação do pedido.

## Configuração para homologação

1. Aplique a migração `0017_order_shipping_service.sql`.
2. Preencha o peso em gramas e as dimensões em milímetros da embalagem em **Admin → Produtos**. Para kits, informe a embalagem do kit. Para produtos com variações, preencha `weight_grams`, `width_mm`, `height_mm` e `length_mm` em cada registro de `product_variants` pelo Supabase.
3. Configure `NEXT_PUBLIC_FREIGHT_MODE=melhor-envio`, `MELHOR_ENVIO_SANDBOX=1`, `MELHOR_ENVIO_ORIGIN_CEP` com oito dígitos, `MELHOR_ENVIO_TOKEN` com o token de sandbox e `MELHOR_ENVIO_USER_AGENT` com o nome da integração e o e-mail de contato. Gere novo build ao alterar o modo.
4. Cote um CEP atendido, selecione o serviço no checkout em homologação e compare preço e transportadora na confirmação do pedido. Valide também uma embalagem sem dimensões e um CEP sem cobertura.

A cotação pode ser reaproveitada por até cinco minutos para a mesma origem, destino e composição de itens. Se o serviço ficar indisponível ou o preço mudar, o checkout pede uma nova seleção. Sem o modo Melhor Envio, vale a regra de frete fixo já usada pela loja.

## Regras de frete grátis

Aplique também a migração `0018_free_shipping_rules.sql`. No painel, abra **Frete grátis** e cadastre uma regra ativa com CEP inicial, CEP final e subtotal mínimo em reais. As duas pontas do intervalo contam. Para uma política nacional, use `00000000` a `99999999`. Repita o cadastro para faixas separadas. O pedido usa o subtotal dos produtos antes do desconto no Pix e de cupons.

Quando pelo menos uma regra se aplica, a opção mais barata exibida pelo Melhor Envio fica grátis. Os demais serviços conservam seus preços. O valor original fica no registro do serviço para a operação de envio. As regras são consultadas após a cotação, inclusive quando a resposta da transportadora está em cache, e entram em vigor na próxima consulta. O checkout pede uma nova seleção se o valor selecionado mudar. O modo de frete fixo mantém a política de R$ 199.

A emissão de etiquetas e a atualização automática de rastreio ficam para as etapas seguintes.
