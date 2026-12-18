# Licenças de software

Aplique `0034_software_licenses.sql`. Em **Admin → Produtos**, escolha **Sistema** e informe quantos dispositivos a licença permite. O limite fica registrado no pedido. A confirmação de pagamento emite uma chave para cada sistema licenciado no pedido. O titular encontra a chave em **Minha conta → Licenças**. Produtos sem limite configurado usam o fluxo normal de entrega.

## Integração do aplicativo

A implementação do sistema vendido deve chamar `POST /api/licencas/ativar` por HTTPS antes de liberar uso. Envie a chave no cabeçalho `Authorization: Bearer <chave>` e JSON com `productId` (ID do produto integrado) e `deviceId` (UUID v4 gerado uma vez e preservado em armazenamento local seguro). O aplicativo deve manter os dois identificadores e a licença na instalação, sem registrar chave ou identificador em URL ou log.

Uma ativação aceita retorna `200` com `{"active":true}`. A mesma instalação pode validar novamente sem consumir vaga. Uma tentativa acima do limite retorna `409` com `error: "device_limit"`. Uma licença indisponível, expirada, reembolsada ou de outro produto retorna `403`. Em `429` ou `503`, respeite `Retry-After` quando presente e tente novamente.

O endpoint verifica a situação da compra a cada chamada. Reembolsos revogam a chave e suas ativações. Valide periodicamente no aplicativo para que a expiração ou revogação seja reconhecida. O limite conta instalações registradas pelo identificador persistido.
