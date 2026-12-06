# Fase 10B · Acessibilidade do checkout

## Escopo verificado

- O atalho de teclado leva ao conteúdo principal. A seleção de Pix e cartão usa um grupo de opções nativo e indica visualmente o foco com contorno no cartão da opção. [Foco visível](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)
- O primeiro campo inválido recebe foco. O navegador expõe rótulo, erro associado e estado inválido na árvore de acessibilidade. [Identificação de erros](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html)
- A página do pedido expõe a mudança de status do pagamento, a expiração do Pix e o retorno da cópia. Em caso de falha na área de transferência, seleciona o código para cópia manual. [Mensagens de status](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

## Contraste dos controles

| Elemento | Par de cores | Contraste |
|---|---|---:|
| Botão Comprar | Branco em `sol-700` | 5,81:1 |
| Botão Pix | Branco em `mandacaru-700` | 6,96:1 |
| Dica de preenchimento | `ink-500` em branco | 5,38:1 |
| Aviso de erro | `coral-600` em `coral-50` | 4,60:1 |
| Borda de entrada | `ink-400` em branco | 3,05:1 |
| Contorno de foco padrão | `brand-500` em branco | 5,18:1 |

Os valores usam os tokens do tema e a fórmula de luminância relativa. As combinações de texto da tabela superam 4,5:1 e os contornos superam 3:1. [Contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contraste de componentes](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

`tests/e2e/checkout.spec.ts` cobre teclado, foco após erro, descrição acessível, cópia manual do Pix e aprovação no checkout simulado. A validação manual com leitores de tela e no checkout hospedado permanece na homologação.

## Auditoria automatizada da loja

O teste `accessibility.spec.ts` roda axe-core na home, na categoria, na página de produto e no checkout com item. A navegação pública inclui o banner de cookies. O CI executa as regras automatizáveis de nível A e AA disponíveis para WCAG 2.0, 2.1 e 2.2 em Chromium e WebKit móvel. Cada falha inclui a regra, o elemento afetado e o relatório do axe como anexo.

Os ajustes contemplam contraste de preços anteriores, selos e rótulos de filtros, nomes acessíveis dos links do cabeçalho e do carrinho e a área de toque do link de privacidade. A verificação com leitor de tela e com o checkout hospedado complementa o teste automático.
