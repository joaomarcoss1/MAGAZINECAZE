import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCarrierQuotes } from "../src/lib/shipping/carrier-response";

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
