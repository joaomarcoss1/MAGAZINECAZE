# Design system — Magazine Cazé

Identidade inspirada no Nordeste: **mar, sol e sertão**. Os tokens ficam em `src/app/globals.css` (`@theme` do Tailwind v4) e viram classes como `bg-brand-700`, `text-sol-500` e `bg-areia-50`.

## Paleta

| Token | Nome | Hex principal | Uso |
|---|---|---|---|
| `brand` | Azul Atlântico | `#0F4772` (700) | Marca, cabeçalho, navegação, links. Transmite confiança. |
| `sol` | Laranja Sol | `#F66510` (500) | **Somente CTAs de compra** ("Comprar agora", "Finalizar") e urgência. |
| `caja` | Amarelo Cajá | `#FFC93C` (400) | Destaques, estrelas, busca, selos "Novo". |
| `mandacaru` | Verde Mandacaru | `#1F9D6B` (500) | Pix, descontos, sucesso, "acesso imediato". |
| `areia` | Areia | `#FCFAF6` (50) | Fundo da página e superfícies neutras quentes. |
| `ink` | Tinta | `#1A1F2B` (900) | Textos. |
| `coral` | Coral | `#E5484D` (500) | Selos de oferta, erros, estoque baixo. |

**Regra de ouro:** laranja = comprar. Se tudo for laranja, nada chama atenção.
O azul organiza, o verde tranquiliza (dinheiro e Pix) e o amarelo destaca.

## Tipografia
- **Plus Jakarta Sans** (títulos e preços): geométrica, moderna, com cara de varejo premium.
- **Inter** (texto e interface): ótima leitura em telas pequenas.

As fontes são servidas pelo próprio site (pacotes `@fontsource`), sem depender do Google Fonts.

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

## Movimento e interações (v2)

Tokens em `globals.css`: `--ease-spring`, `--ease-out-expo` e animações `fade-up`, `slide-in-right`, `pop`, `shimmer`, `float`, `marquee`, `pulse-ring`. Utilitários: `btn-shine` (brilho no botão de compra), `skeleton`, `reveal` (com `<Reveal>`), `glass` (cabeçalho ao rolar). Tudo respeita `prefers-reduced-motion`.

| Elemento | Referência | Onde |
|---|---|---|
| Botões `buy` (laranja, brilho) e `cart` (amarelo) | Amazon | `ui/button.tsx` |
| Carrinho lateral com barra de frete grátis | Amazon / Shopee | `cart/cart-drawer.tsx` |
| Busca com sugestões, recentes e categorias | Mercado Livre | `layout/search-bar.tsx` |
| Mega menu de categorias | Magalu | `layout/category-menu.tsx` |
| Carrossel do topo + promos laterais | Mercado Livre | `home/hero-carousel.tsx`, `home/side-promos.tsx` |
| Categorias em círculos | Shopee | `home/category-circles.tsx` |
| Ofertas relâmpago com contagem regressiva | Shopee | `home/flash-deals.tsx` |
| Mais vendidos em abas | Magalu | `home/tabbed-products.tsx` |
| Favoritos (coração) + página `/favoritos` | todos | `product/wishlist-button.tsx` |
| Caixa de compra fixa, quantidade, CEP, abas, barra fixa no celular | Mercado Livre | `product/buy-box.tsx`, `shipping-estimator.tsx`, `product-tabs.tsx` |
| Vistos recentemente | Amazon | `product/recently-viewed.tsx` |
| Barra inferior no celular, toasts, voltar ao topo | Shopee | `layout/mobile-tab-bar.tsx`, `ui/toaster.tsx` |

## Produtos de lojas parceiras

Produtos com `externalUrl` + `externalStore` (amazon, mercadolivre, shopee, magalu, kabum) levam para a loja parceira (`rel="sponsored"`, nova aba) e o checkout os recusa.

Dados reais conferidos em 03/12/2026 (`PRICES_CHECKED_AT` em `src/lib/catalog/seed.ts`):
- **11 eletrônicos e acessórios da KaBuM!**: link do anúncio (`/produto/{código}`), foto oficial, preço, nota e nº de avaliações lidos da própria página. O site exibe o valor como *preço de referência*.
- **12 livros da Amazon**: página oficial `/dp/{ISBN-10}` e capa oficial (`m.media-amazon.com/images/P/{ISBN-10}…`). Preço não exibido, porque a Amazon bloqueia leitura automatizada.

Avaliações de exemplo nunca aparecem em produtos de parceiros. Para ganhar comissão, troque os links pelos seus links de afiliado (Amazon Associados, KaBuM! Afiliados) no admin ou em `seed.ts`, e atualize os preços periodicamente (ou zere `priceCents` para ocultá-los).
