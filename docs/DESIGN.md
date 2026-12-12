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

A barra principal e o rodapé usam azul-marinho sólido, com detalhes dourados. O fundo areia recebe o símbolo da marca em repetição discreta. Áudio usa violeta, Informática usa azul, Estudos usa âmbar e Livros usa turquesa. Os cartões têm contorno na cor do departamento.

O símbolo da marca em `public/marca/caze-simbolo.webp` e o ícone em `src/app/icon.png` foram produzidos a partir da imagem do ImageGen integrado. Texto usado na geração:

> Create one refined logo SYMBOL for Brazilian premium retail brand Magazine Cazé. Transparent background, a single flat SOLID burnished light gold (#dfaf62) emblem, no text or letters, no surrounding badge. Combine a rising sun (small perfect gold circle) with an abstract open magazine or book formed by three broad, flowing and crisply separated page strokes which recall Atlantic ocean waves. Compact approximately square composition. Simple geometry, generous negative space, crisp edges, small-size legibility, quiet sophistication. Center the emblem and make it use 80% of canvas. No gradient, lighting, texture, shadow, border, mockup or additional variants. True alpha transparency.

O banner editorial `public/editorial/estudio-em-cores.webp` foi gerado pelo ImageGen integrado. Texto usado na geração:

> Wide 3:2 premium Brazilian ecommerce campaign background, bold COLOR. Left 45% smooth deep royal violet gradient, perfectly clean for overlaid white type, no elements there. On the RIGHT: photoreal coral headphones, vivid turquoise notebooks, yellow pencil, lilac unbranded calculator, on sculptural warm mango and pink curved platforms, with saturated cobalt and lilac studio backdrop and crisp diagonal sunshine. Modern Brazilian editorial design, sophisticated materials, sculptural color-blocking, polished and joyous. Balanced layout, right crop mobile safe. No letters, no logos, no watermarks, no text.

Os cartões têm fotos e capas dos produtos, com links para fabricantes, editoras ou varejistas. As imagens dos itens acrescentados nesta versão vieram das páginas da Logitech e da Editora Sextante. As transições da vitrine respeitam `prefers-reduced-motion`.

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
