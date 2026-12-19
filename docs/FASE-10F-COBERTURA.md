# Fase 10F · Cobertura das regras de negócio

Execute `npm run test:coverage` com Node 24.23.0. O CI usa o relatório do Node e exige pelo menos **80% de cobertura de linhas** no conjunto de módulos em `scripts/test-unit.mjs`. A medição inclui os arquivos do conjunto que ainda não foram importados por testes.

O conjunto mede regras de checkout, pagamentos, cupons, consentimento, pedidos, repasse a fornecedores, frete, documentos fiscais, catálogo e entrega digital. Também exibe cobertura de funções e ramificações. As políticas SQL, os fluxos completos no navegador e as chamadas reais de fornecedores são verificados nas respectivas etapas de integração e homologação.

O resultado inicial com Node 24.23.0 foi **96,28% de linhas**, **82,96% de ramificações** e **96,85% de funções**. As novas verificações simulam o gateway de pagamento e o serviço fiscal em memória. [Cobertura no executor de testes do Node.js](https://nodejs.org/docs/latest-v24.x/api/test.html#collecting-code-coverage)
