# Medição local do checkout

O script `scripts/benchmark-checkout.pgbench` exercita a criação transacional de pedidos digitais usando dados de seed. Prepare um banco PostgreSQL descartável e local com nome `caze_bench_checkout`, migrações aplicadas e catálogo de teste. Use um diretório temporário para os logs.

```sh
pgbench -h "$CAZE_BENCH_SOCKET" -p "$CAZE_BENCH_PORT" -d caze_bench_checkout \
  -n -c 12 -j 4 -T 60 -R 5 -L 1000 -l \
  --log-prefix "$CAZE_BENCH_LOG" -f scripts/benchmark-checkout.pgbench
```

O ritmo de cinco transações por segundo equivale a 300 por minuto no banco local. Compare transações concluídas, erros, transações puladas e latência de agendamento. No log de cada transação, a terceira coluna é a latência em microssegundos. Ordene essas amostras para calcular o p95. [Referência do pgbench](https://www.postgresql.org/docs/current/pgbench.html)

O percurso mede a transação SQL com produto digital. Ainda é preciso medir em staging navegação simultânea, frete, checkout HTTP, chamadas a provedores, pico de webhooks e conexões disponíveis.

## Carga HTTP em demonstração

Instale o k6 e rode `npm run build` seguido de `npm run benchmark:http`. O executor abre uma instância efêmera em loopback com banco, gateway e Redis desabilitados. O script verifica o banner de demonstração e usa apenas o endereço local criado pelo executor.

O ensaio mantém oito clientes navegando e inicia cinco checkouts Pix simulados por segundo durante um minuto. O resumo separa latência, falhas e iterações perdidas. Para passar um executável do k6 de forma explícita ou rodar a verificação curta, use `node scripts/benchmark-local.mjs caminho/do/k6 --smoke`. [Taxa de chegada constante no k6](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/)
