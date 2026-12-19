import assert from "node:assert/strict";
import { test } from "node:test";
import type { Order } from "../src/lib/orders/types";
import { labelRequest, labelSender, privatePrintUrl } from "../src/lib/shipping/label-data";

const sender = labelSender.parse({
  name: "Loja Exemplo", email: "loja@example.com", phone: "85912345678", company_document: "12345678000199",
  state_register: "123456789", address: "Rua da Loja", number: "10", district: "Centro", city: "Fortaleza",
  state_abbr: "CE", postal_code: "60000000",
});
const volume = { dimensions: { height: 5, width: 10, length: 15 }, weight: "0.25", insurance_value: "20.99" };
const order = {
  id: "pedido-local", customer: { name: "Cliente Exemplo", phone: "85912345678", cpf: "52998224725", email: "cliente@example.com" },
  shippingAddress: { street: "Rua A", number: "1", district: "Centro", city: "Fortaleza", cep: "60001000", state: "CE" },
  shippingService: { id: "1", carrier: "Correios", packages: [volume], originCep: "60000000" },
  items: [{ type: "fisico", title: "Livro", quantity: 1, unitPriceCents: 2099 }, { type: "ebook", title: "Digital", quantity: 1, unitPriceCents: 1200 }],
} as Order;

test("usa os volumes cotados e envia somente os itens físicos para a etiqueta", () => {
  const key = "1".repeat(44);
  const body = labelRequest(order, sender, key);
  assert.equal(body.service, 1);
  assert.equal(body.to.postal_code, "60001000");
  assert.deepEqual(body.products, [{ name: "Livro", quantity: 1, unitary_value: "20.99" }]);
  assert.deepEqual(body.volumes, [{ height: 5, width: 10, length: 15, weight: 0.25 }]);
  assert.equal(body.options.insurance_value, 20.99);
  assert.equal(body.options.invoice.key, key);
  assert.deepEqual(body.options.tags, [{ tag: order.id, url: null }]);
});

test("impede uso de outro CEP de origem e etiqueta única dos Correios com dois volumes", () => {
  const key = "1".repeat(44);
  assert.throws(() => labelRequest(order, { ...sender, postal_code: "60111111" }, key), /diverge/);
  assert.throws(() => labelRequest({ ...order, shippingService: { ...order.shippingService!, packages: [volume, volume] } }, sender, key), /uma etiqueta por volume/);
});

test("aceita apenas endereço HTTPS de impressão no domínio do provedor", () => {
  assert.equal(privatePrintUrl("https://sandbox.melhorenvio.com.br/print"), "https://sandbox.melhorenvio.com.br/print");
  assert.equal(privatePrintUrl("https://melhorenvio.com.br.example.com/print"), null);
  assert.equal(privatePrintUrl("http://melhorenvio.com.br/print"), null);
});
