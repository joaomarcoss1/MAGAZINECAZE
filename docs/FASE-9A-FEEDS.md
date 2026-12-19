# Feeds do catálogo

Aplique `0067_catalog_merchant_feeds.sql`. No admin, abra um produto físico simples, marque a inclusão nos feeds e preencha a marca, a condição, o estoque e a imagem. Informe o GTIN do fabricante quando existir. Depois de salvar, confira a publicação do produto. Os feeds usam o preço promocional quando ele está vigente.

- Google Merchant Center usa `/feeds/google.xml`. [Especificações de atributos no Merchant Center](https://support.google.com/merchants/answer/7052112)
- Meta usa `/feeds/meta.csv`. Para aparecer também nesse feed, use uma imagem JPG, PNG ou GIF de uma origem autorizada. [Requisitos de catálogo da Meta](https://secure.facebook.com/business/tools/shops/catalog-data)

Os arquivos incluem produtos físicos simples selecionados explicitamente, inclusive itens fora de estoque. Variantes e kits precisam de oferta própria para evitar divergências de preço ou disponibilidade. Use `NEXT_PUBLIC_SITE_URL` com o domínio verificado para gerar os links. Cadastre os feeds no painel de cada plataforma e confira o diagnóstico antes de divulgar os produtos.
