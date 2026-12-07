# Fase 10C · Desempenho móvel

A auditoria usa o Lighthouse em Chromium com configuração móvel e abre uma loja de demonstração em loopback. Mede home, categoria ENEM e Vestibulares, produto ENEM Completo 2027 e checkout com esse produto no carrinho. Antes de medir, adiciona o produto pela interface e seleciona os cookies necessários. O navegador preserva o carrinho e limpa o cache HTTP entre amostras.

## Execução

Instale o Chromium com `npx playwright install chromium`, compile com `npm run build` e rode `npm run audit:performance`. Para medir uma amostra por rota, use `npm run audit:performance -- --quick`. O workflow **Lighthouse móvel** roda no GitHub Actions quando o PR altera as telas e componentes medidos. Também aceita execução manual e publica os resultados como artefato.

Cada execução padrão usa três amostras por rota. A mediana precisa atingir 90 pontos e respeitar o orçamento abaixo. A quantidade em KiB mede JavaScript transferido na navegação.

| Rota | Orçamento de JavaScript |
|---|---:|
| Home | 260 KiB |
| Categoria ENEM e Vestibulares | 260 KiB |
| Produto ENEM Completo 2027 | 280 KiB |
| Checkout com item | 270 KiB |

Os números são de laboratório. Confirme a medição em staging com catálogo real e serviços configurados antes do lançamento. Os arquivos JSON e o resumo são gravados em `test-results/lighthouse`. [Notas de desempenho do Lighthouse](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring)

## Resultado da Fase 10D

| Rota | Lighthouse móvel | JavaScript transferido |
|---|---:|---:|
| Home | 97 | 239,4 KiB |
| Categoria ENEM e Vestibulares | 99 | 188,1 KiB |
| Produto ENEM Completo 2027 | 99 | 239,4 KiB |
| Checkout com item | 99 | 197,4 KiB |

Medianas de três amostras da compilação local da loja de demonstração. A atribuição de campanha carrega sob demanda. A primeira página do catálogo é renderizada no servidor, e o navegador recebe apenas os dados necessários para mostrar novas páginas e usar o carrinho.

## Redução de tráfego inicial

O navegador passou a solicitar as rotas vinculadas da vitrine quando o cliente navega. O SDK da lista de desejos é carregado ao consultar ou alterar a lista. O carrinho, o checkout e os links continuam operáveis durante a navegação normal. [Prefetch no App Router](https://nextjs.org/docs/app/api-reference/components/link#prefetch)

| Rota | JavaScript antes | JavaScript depois | Prefetch RSC antes | Prefetch RSC depois |
|---|---:|---:|---:|---:|
| Home | 239,4 KiB | 164,3 KiB | 12 | 0 |
| Categoria | 188,1 KiB | 166,5 KiB | 5 | 0 |
| Produto | 239,4 KiB | 217,6 KiB | 7 | 0 |
| Checkout | 197,4 KiB | 175,8 KiB | 5 | 0 |

As duas rodadas locais usaram três amostras por rota. O índice de CPU informado pelo Lighthouse caiu de 1.224–1.363 para 572–628, considerando a mediana de cada rota. As notas locais de 77, 75, 75 e 76 ficaram abaixo de 90. Na execução de 07/12/2026, o CI marcou 99 em cada uma das quatro rotas e respeitou os limites de JavaScript da tabela. Confira a experiência em staging com o catálogo e as integrações de teste antes do lançamento. [Relatório da execução no CI](https://github.com/joaomarcoss1/MAGAZINECAZE/actions/runs/47811492602/artifacts/16055592598)
