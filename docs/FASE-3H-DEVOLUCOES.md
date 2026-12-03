# Trocas e devoluções

Aplique a migração `0023_order_returns.sql`. Em **Minha conta → Meus pedidos**, o cliente abre **Trocas e devoluções** no pedido físico e registra uma solicitação para seus itens físicos até o fim do sétimo dia corrido após a entrega registrada. O atendimento também fica disponível para pedidos fora desse fluxo e solicitações parciais. Cada pedido tem um protocolo.

Em **Admin → Pedidos → Trocas e devoluções**, o operador acompanha a solicitação e registra o código de postagem reversa. Para envio original pelo Melhor Envio, com um volume e no ambiente configurado, o painel pode preparar o frete reverso PAC no carrinho. Confira o valor, compre e gere o código no Melhor Envio, depois disponibilize o código na solicitação. A integração do Melhor Envio oferece devolução por código dos Correios. O sandbox permite preparar o frete reverso no carrinho, com geração de código disponível em produção conforme a documentação do provedor.

Após registrar o recebimento, uma solicitação de troca pode ser concluída no painel. Para devolução integral de pedidos apenas físicos, o painel oferece o reembolso via Mercado Pago com a chave do protocolo para impedir repetição. Pedidos mistos e devoluções parciais devem ser revisados no atendimento e no painel de pedidos conforme o valor e os itens envolvidos.

[Logística reversa do Melhor Envio](https://docs.melhorenvio.com.br/reference/inserir-logistica-reversa-no-carrinho)
