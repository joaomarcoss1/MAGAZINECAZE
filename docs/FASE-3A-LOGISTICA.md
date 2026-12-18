# Fase 3A — Operação inicial de entregas

Aplique as migrações 0015 e 0016 em staging antes do deploy. Nenhuma variável nova é necessária.

## Variações físicas

Cadastre cada opção em product_variants com SKU, preço, estoque e os atributos em options. A vitrine exige uma opção válida quando há variações. O carrinho guarda o par produto e variação, inclusive após login. O checkout lê o preço atual da variação, grava seu SKU no item e reserva seu próprio estoque. Cancelar um pedido pendente devolve a quantidade à opção correspondente. O estoque agregado do produto continua aplicável aos produtos simples. Kits não aceitam componentes com variações até que seja possível configurar o SKU exato de cada componente.

## Operação inicial

Depois do pagamento, um pedido físico entra em Pago. Em Admin → Pedidos, inicie a separação, registre o rastreio e marque como enviado. Em seguida, confirme a entrega. O botão de devolução registra que a mercadoria foi recebida de volta. Ele não gera etiqueta reversa nem autoriza um reembolso. A página do pedido mostra o histórico e o código de rastreio. O registro de envio continua alimentando a fila de notificações da Fase 2.

## Próximas entregas

- Cotar frete por CEP e dimensões na vitrine, carrinho e checkout. Validar a origem e a conta sandbox do Melhor Envio ou Frenet.
- Integrar etiquetas e rastreio automático, cadastrar fornecedores e encaminhar pedidos.
- Abrir solicitações de devolução pelo comprador e integrar logística reversa.
- Homologar a entrega e as integrações de pagamento e notificações em staging. Medir p95 e LCP com o catálogo de cinco mil produtos.
