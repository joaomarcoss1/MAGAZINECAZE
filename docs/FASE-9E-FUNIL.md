# Funil próprio da loja

A migração `0069_storefront_funnel_events.sql` acrescenta visualização de produto, adição ao carrinho e início do checkout ao relatório financeiro. O pagamento continua sendo confirmado pelo pedido registrado no banco.

A loja conta cada etapa uma vez por navegador dentro do mesmo bloco de 30 minutos, após consentimento para métricas. As contagens de cada etapa são independentes. Uma pessoa pode voltar ao checkout por outro bloco ou por outro dispositivo. A coleta começa quando a etapa é publicada.

O endereço da página, o produto escolhido e o conteúdo do carrinho ficam fora do registro de etapas. O relatório exibe apenas totais. A rotina já existente de retenção das visitas também encerra a retenção das etapas correspondentes.
