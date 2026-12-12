import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { cachedRedis } from "../src/lib/cache/shared-redis";
import { parseCarrierQuotes } from "../src/lib/shipping/carrier-response";
import { discountCheapestFreight, freeShippingRule } from "../src/lib/shipping/free-shipping";

test("ordena os serviços pelo preço e usa os valores personalizados do Melhor Envio", () => {
  const packages = [{ weight: 0.25 }];
  const quotes = parseCarrierQuotes([
    { id: 2, name: "SEDEX", company: { name: "Correios" }, price: "35.00", delivery_time: 3 },
    { id: 1, name: "PAC", company: { name: "Correios" }, price: "20.00", custom_price: "17.95", delivery_time: 9, custom_delivery_time: 7, packages },
    { id: 3, name: "Transportadora", company: { name: "Exemplo" }, error: "CEP não atendido" },
    { id: 4, name: "Inválido", company: { name: "Exemplo" }, price: "-5", delivery_time: 2 },
  ]);
  assert.deepEqual(quotes, [
    { id: "1", name: "PAC", carrier: "Correios", priceCents: 1795, days: 7, packages },
    { id: "2", name: "SEDEX", carrier: "Correios", priceCents: 3500, days: 3, packages: undefined },
  ]);
});

test("descarta respostas inválidas ou sem prazo de entrega", () => {
  assert.deepEqual(parseCarrierQuotes({ message: "Indisponível" }), []);
  assert.deepEqual(parseCarrierQuotes([{ id: 1, name: "PAC", company: { name: "Correios" }, price: "17.95" }]), []);
});

test("valida a faixa de CEP e converte o mínimo em centavos", () => {
  const form = { name: "Capital", cep_start: "01200-000", cep_end: "01299999", minimum_cents: "199,90" };
  assert.deepEqual(freeShippingRule.parse(form), { ...form, cep_start: "01200000", minimum_cents: 19990 });
  assert.equal(freeShippingRule.safeParse({ ...form, cep_end: "01199999" }).success, false);
  assert.equal(freeShippingRule.safeParse({ ...form, minimum_cents: "10,001" }).success, false);
});

test("zera a opção mais barata e mantém o valor da transportadora", () => {
  const service = { name: "Entrega", carrier: "Correios", days: 5 };
  const faster = { ...service, id: "2", priceCents: 3000 };
  const cheaper = { ...service, id: "1", priceCents: 1800, packages: [{ weight: 1 }] };
  const quotes = [faster, cheaper];
  assert.deepEqual(discountCheapestFreight(quotes, false), quotes);
  assert.deepEqual(discountCheapestFreight(quotes, true), [faster, { ...cheaper, priceCents: 0, carrierPriceCents: 1800 }]);
  assert.equal(cheaper.priceCents, 1800);
  assert.deepEqual(discountCheapestFreight([], true), []);
});


test("cache Redis normaliza a chave, valida entradas e usa a origem se o serviço cair", async (t) => {
  const env = process.env;
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
  env.UPSTASH_REDIS_REST_TOKEN = "token-de-teste";
  t.after(() => {
    if (url === undefined) delete env.UPSTASH_REDIS_REST_URL;
    else env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete env.UPSTASH_REDIS_REST_TOKEN;
    else env.UPSTASH_REDIS_REST_TOKEN = token;
  });

  const schema = z.object({ city: z.string() });
  const commands: unknown[][] = [];
  let stored: unknown = null;
  const loader = t.mock.fn(async () => ({ city: "Fortaleza" }));
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    const args = JSON.parse(String(options.body)) as unknown[];
    commands.push(args);
    if (args[0] === "SET") return Response.json({ result: "OK" });
    if (stored === "offline") return new Response(null, { status: 503 });
    return Response.json({ result: stored });
  });

  const read = () => cachedRedis("cep", "60001000", 86400, schema, loader);
  assert.deepEqual(await read(), { value: { city: "Fortaleza" }, outcome: "miss" });
  assert.match(String(commands[0][1]), /^caze:cache:v1:cep:[a-f0-9]{64}$/);
  assert.equal(commands[1][1], commands[0][1]);
  assert.deepEqual(commands[1].slice(3), ["EX", 86400]);

  stored = '{"city":"Fortaleza"}';
  assert.deepEqual(await read(), { value: { city: "Fortaleza" }, outcome: "hit" });
  assert.equal(loader.mock.callCount(), 1);
  stored = '{"city":false}';
  assert.equal((await read()).outcome, "miss");
  stored = "offline";
  assert.deepEqual(await read(), { value: { city: "Fortaleza" }, outcome: "unavailable" });
  assert.equal(commands.at(-1)?.[0], "GET");
});
