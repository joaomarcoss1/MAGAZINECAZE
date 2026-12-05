# Fase 10E · Isolamento de pedidos

A migração `0073_customer_order_isolation.sql` aplica a mesma regra de propriedade a pedidos, itens, acessos digitais e à lista da conta. Um pedido vinculado usa o ID da conta proprietária. Uma compra como convidado pode aparecer após a confirmação de e-mail pelo fluxo já usado na entrega digital. A equipe administrativa mantém a consulta no painel autorizado.

A suíte com Supabase local confere proprietários distintos, e-mails de contato diferentes da conta proprietária, pedido de convidado e a página Minha conta. O teste usa duas contas efêmeras e remove os dados ao final. A página de acompanhamento por link privado continua exibindo o resumo existente da compra.
