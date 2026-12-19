# Fase 9I · Meta Pixel e TikTok Pixel

A loja pede autorização ao servidor antes de enviar visualização de produto, adição ao carrinho, início de checkout ou compra a um pixel. Os eventos transmitem identificadores de catálogo, quantidades, preços e valor. Os scripts executam em uma página isolada em outra origem HTTPS, com `Referer` suprimido e uma política CSP própria. A revogação remove a página isolada.

## Homologação

1. Adicione uma origem HTTPS distinta para a página isolada, por exemplo `https://pixels.seudominio.com.br`, na implantação da loja. Configure-a em `NEXT_PUBLIC_MARKETING_FRAME_ORIGIN` e defina a origem canônica em `NEXT_PUBLIC_SITE_URL`. Estas duas variáveis são lidas na compilação.
2. Preencha `META_PIXEL_ID` e `TIKTOK_PIXEL_ID` com IDs de teste. Habilite `META_BROWSER_PIXEL_ENABLED=1` e `TIKTOK_BROWSER_PIXEL_ENABLED=1` individualmente conforme a conta que for conferir.
3. Desative regras de captura automática, correspondência avançada e eventos adicionais nas contas de teste. Confirme os eventos `ViewContent`, `AddToCart` e `InitiateCheckout` e os IDs de catálogo nos painéis. Valide com marketing desligado, ligado e revogado, inclusive em navegadores que limitam cookies de terceiros.
4. Confira que a origem dos pixels carrega somente `/integracoes/pixels` e redireciona as demais páginas à loja. Os URLs de pedido e os campos das páginas de compra não são passados aos pixels.

O envio pode ser afetado por bloqueadores e restrições do navegador. Compare as contagens com o funil interno. [Eventos da Meta](https://developers.facebook.com/documentation/meta-pixel/reference#standard-events) · [Eventos do TikTok](https://ads.tiktok.com/resources/help/article/standard-events-parameters?lang=en)

## Fase 9J · Compra confirmada

Aplique `0072_browser_purchase_pixels.sql`. Depois de um pagamento aprovado em homologação, abra a confirmação no mesmo navegador que autorizou marketing e fez o pedido. Recarregue a página e repita em duas abas. O servidor libera a entrega de uma compra por pixel apenas uma vez e por até 24 horas após o pagamento.

Para medir `Purchase` pelo Meta Pixel, habilite também a Conversions API com o mesmo ID de pixel. Confira no Gerenciador de Eventos que navegador e servidor usam a mesma referência de conversão. A referência nova é independente do link privado do pedido. As entradas que já existiam na fila preservam a referência anterior para que um reenvio use o identificador original. [Deduplicação de eventos da Meta](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events)

No TikTok, confirme `Purchase` com o valor pago, moeda e itens. O envio depende da visita à confirmação com marketing autorizado. [Eventos do TikTok](https://ads.tiktok.com/resources/help/article/standard-events-parameters?lang=en)
