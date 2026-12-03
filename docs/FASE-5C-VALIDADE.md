# Validade do acesso digital

Aplique `0032_access_expiry.sql`. Em **Admin → Produtos**, informe a validade em dias para o produto digital. Deixe em branco para manter acesso sem prazo definido.

O prazo é gravado na criação do pedido e começa na aprovação do pagamento. Compras anteriores mantêm a condição já concedida. A área do aluno e os downloads verificam a validade a cada acesso. Certificados já emitidos permanecem disponíveis ao titular enquanto o pedido estiver pago.

A fila de e-mail registra um aviso por produto nos sete dias anteriores ao vencimento. Mantenha o cron de notificações e o remetente configurados. Após o vencimento, Minha conta oferece o caminho para comprar novo acesso.
