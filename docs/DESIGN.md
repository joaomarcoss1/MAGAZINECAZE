# Design system — Magazine Cazé

Identidade inspirada no Nordeste: **mar, sol e sertão**. Os tokens ficam em `src/app/globals.css` (`@theme` do Tailwind v4) e viram classes como `bg-brand-700`, `text-sol-500` e `bg-areia-50`.

## Paleta

| Token | Nome | Hex principal | Uso |
|---|---|---|---|
| `brand` | Azul Atlântico | `#0F4772` (700) | Marca, cabeçalho, navegação, links. Transmite confiança. |
| `sol` | Laranja Sol | `#F66510` (500) | **Somente CTAs de compra** ("Comprar agora", "Finalizar") e urgência. |
| `caja` | Amarelo Cajá | `#FFC93C` (400) | Destaques, estrelas, busca, selos "Novo". |
| `mandacaru` | Verde Mandacaru | `#1F9D6B` (500) | Pix, descontos, sucesso, "acesso imediato". |
| `areia` | Areia | `#F8F7F3` (50) | Fundo da página e superfícies neutras quentes. |
| `ink` | Tinta | `#1A1F2B` (900) | Textos. |
| `coral` | Coral | `#E5484D` (500) | Selos de oferta, erros, estoque baixo. |

**Regra de ouro:** laranja = comprar. Se tudo for laranja, nada chama atenção.
O azul organiza, o verde tranquiliza (dinheiro e Pix) e o amarelo destaca.

## Tipografia
- **Plus Jakarta Sans** (títulos e preços): geométrica, moderna, com cara de varejo premium.
- **Inter** (texto e interface): ótima leitura em telas pequenas.

As fontes são servidas pelo próprio site (pacotes `@fontsource`), sem depender do Google Fonts.

A identidade da vitrine combina azul-marinho, dourado e coral. O fundo bege quente usa uma única marca-d’água em grande escala. A cor de cada departamento reaparece nos filtros e no contorno dos cartões. Os produtos próprios aparecem antes da seleção de parceiros quando há itens publicados.

O monograma `public/marca/caze-mercado.webp` e o ícone `src/app/icon.png` foram criados com o ImageGen integrado. Descrição usada:

> Create ONE distinctive logo symbol for MAGAZINE CAZÉ, a premium online department store from Brazil. An original compact geometric MC monogram, two confidently cut folded bands locking together in a compact nearly square shape. The two nested open forms subtly evoke the shelves and aisles of a digital marketplace, with a characteristic diagonal cut rising to the right. Strong memorable silhouette that survives favicon size. Refined modern retail brand identity, bold enough to own a storefront like major online retailers, with modern architectural geometry and clean Brazilian editorial character. Main shape solid champagne gold #e7ba70, one short terminal accent in coral #ff755f, large negative space between the forms, fully transparent canvas. Flat brand artwork, no mockup, no shadow, no gradient, no literal shopping bag, no cart, no pointer, no text or lettering outside the monogram, no slogans, no existing brand shape. Center and fill 78% of the square.

O banner em `public/editorial/vitrine-nova-colecao.webp` também foi criado com o ImageGen integrado. Descrição usada:

> Wide 3:2 hero photograph for a premium Brazilian digital department store named Magazine Cazé. Art-directed editorial still life with a distinct premium retail palette: midnight marine navy backdrop, matte coral geometric plinth, champagne-gold accents, one vivid teal accent. Right half features modern graphite over-ear headphones, a compact keyboard, two richly colored hardcover books, and one sleek wireless mouse neatly arranged across sculptural steps. Dramatic soft studio window light, crisp true textures, refined shadows and modern Brazilian design spirit. Reserve entire left 45% as smooth well-lit deep navy negative space for white web headline. All objects on right, legible at phone crop. No text, no logos, no labels, no web UI, no packaging or watermark. Stylish premium retailer campaign, photoreal.

A seleção externa exibe fotos e capas com links para fabricantes, editoras ou varejistas. As fotos dos acessórios acrescentados nesta revisão vieram das páginas oficiais da Logitech. As transições respeitam `prefers-reduced-motion`.

## Componentes base (`src/components/ui`)
- `Button` / `ButtonLink`: variantes `buy` (laranja), `primary` (azul), `outline`, `ghost` e `pix` (verde).
- `Badge`: o tom é escolhido automaticamente pelo texto do selo (`badgeTone`).
- `Price`: preço "de/por", % de desconto, parcelamento sem juros e preço no Pix.
- `Rating`: estrelas cajá.
- `Field`: campo de formulário com rótulo, dica e erro.

## Capas geradas
`ProductCover` cria capas elegantes para cada produto (gradiente do tema, motivo de sol e ondas, ícone e título) quando ainda não há imagem.
Basta preencher `image_url` para usar uma arte própria.

## Padrões de conversão aplicados
- Barra de benefícios fixa (Pix, 12x, acesso imediato, atendimento).
- Prova social em cards e na página do produto (nota, avaliações, vendidos).
- Preço ancorado ("de/por") e economia em reais no Pix.
- "Comprar agora" leva direto ao checkout; "Adicionar ao carrinho" mantém o cliente navegando.
- Checkout em uma página, com máscaras, busca de CEP e Pix como opção padrão.
- Garantia de 7 dias visível perto do botão de compra.
