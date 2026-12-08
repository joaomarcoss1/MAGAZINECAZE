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

A vitrine usa azul profundo (`#0B1729`), areia e cajá suave (`#F8DFA8`). O fundo claro com gradientes serve de base para os cartões e a faixa de departamentos. A busca da seleção combina nome, marca e departamento.

A imagem editorial em `public/editorial/estudio-atlantico.webp` foi gerada pelo ImageGen. O pedido descrevia uma fotografia de estúdio em azul profundo, iluminação âmbar, livros e fones de ouvido à direita e espaço livre à esquerda para o título.

A seleção usa imagens dos modelos [JBL Tune 520BT](https://images.kabum.com.br/produtos/fotos/sync_mirakl/466380/xlarge/Headphone-Sem-Fio-JBL-Tune-520bt-Bluetooth-Bateria-At-57Hrs-Comando-De-Voz-Preto_1794418714.png), [Logitech C270](https://images.kabum.com.br/produtos/fotos/37697/webcam-hd-logitech-c270-720p-30-fps-microfone-integrado-usb-2-0-960-000694_1780946241_original.jpg) e [Casio fx-82MS-2](https://images7.kabum.com.br/produtos/fotos/sync_mirakl/319397/xlarge/Calculadora-Cient-fica-Casio-2ND-Edition-Preto-FX-82MS-2W_1781272122.jpg). Cada cartão aponta para a página oficial do fabricante.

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
