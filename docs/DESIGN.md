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

A barra principal e o rodapé usam azul-marinho sólido, com detalhes dourados. O fundo areia recebe uma única marca-d’água em grande escala. Áudio usa violeta, Informática usa azul, Estudos usa âmbar e Livros usa turquesa. Os cartões têm contorno na cor do departamento.

O monograma em `public/marca/caze-monograma.webp` une um C serifado ao contorno de uma sacola. Ele aparece também no ícone `src/app/icon.png`. A arte foi gerada no ImageGen integrado com esta descrição:

> Design ONE elegant retail brand emblem for Magazine Cazé, a premium Brazilian online department store. Make it sophisticated, distinctive and restrained, inspired by the precision of contemporary editorial lettering. The dominant element is a custom champagne-gold letter C with graceful thick-and-thin engraved serif curves and finely cut terminals. Surround it with a slender continuous rounded trapezoid contour and a compact arched handle that quietly suggest a shopping bag. The interior must be completely transparent aside from the C. C centered and comfortably separated from the contour. Outer line thick enough for a 24px icon; proportioned vertical emblem with optically balanced spacing. All shapes flat solid warm champagne gold #dcad66 on a fully transparent background. No background, no words beyond C, no extra marks, no waves, no gradients, no shading, no mockup, no ornamental frame. Keep it clear and readable at 24–48px but beautiful as a large watermark. Show only the final mark, square canvas, emblem occupies 80% of the height.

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
