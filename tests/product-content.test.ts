import assert from "node:assert/strict";
import { test } from "node:test";
import { products } from "../src/lib/catalog/seed";
import { listingSeo, productStructuredData } from "../src/lib/catalog/seo";
import { presentationVideoId, productFaq } from "../src/lib/catalog/product-content";

test("apresentação aceita apenas IDs e links HTTPS do YouTube", () => {
  const id = "7cjVj1ZyzyE";
  assert.equal(presentationVideoId(id), id);
  assert.equal(presentationVideoId("https://youtu.be/" + id + "?si=ignorar"), id);
  assert.equal(presentationVideoId("https://www.youtube.com/watch?v=" + id), id);
  assert.equal(presentationVideoId("https://www.youtube.com.evil.test/watch?v=" + id), null);
  assert.equal(presentationVideoId("https://youtu.be/" + id + "/outro"), null);
  assert.equal(presentationVideoId("http://youtu.be/" + id), null);
});

test("FAQ aceita até 12 entradas únicas com pergunta e resposta", () => {
  const result = productFaq("Prazo? | Dois dias.\n\nInclui nota? | Sim.");
  assert.deepEqual(result.data, [{ question: "Prazo?", answer: "Dois dias." }, { question: "Inclui nota?", answer: "Sim." }]);
  assert.equal(productFaq("Somente pergunta?").success, false);
  assert.equal(productFaq("Prazo? | Dois dias.\nprazo? | Três dias.").success, false);
});

test("SEO de listagem mantém paginação própria e evita indexar filtros", () => {
  assert.deepEqual(listingSeo("/produtos", { pagina: "3" }), { alternates: { canonical: "/produtos?pagina=3" } });
  assert.deepEqual(listingSeo("/produtos", { pagina: "3", q: "pessoa@example.com" }), {
    alternates: { canonical: "/produtos" }, robots: { index: false, follow: true },
  });
});

test("ofertas de produto usam estoque, preço por opção e FAQ real", () => {
  const product = { ...products[0], type: "fisico" as const, stock: 3, faq: [{ question: "Como funciona?", answer: "Consulte a descrição." }] };
  const input = { product, origin: "https://loja.example", category: null, seller: "Loja", kitAvailable: false, variants: [] };
  const first = productStructuredData(input);
  assert.match(JSON.stringify(first), /schema\.org\/OutOfStock/);
  assert.match(JSON.stringify(first), /"@type":"FAQPage"/);
  const second = productStructuredData({ ...input, variants: [
    { id: "fora", product_id: product.id, sku: "1", label: "Azul", price_cents: 1000, stock: 0 },
    { id: "atual", product_id: product.id, sku: "2", label: "Verde", price_cents: 2200, stock: 1 },
  ] });
  assert.match(JSON.stringify(second), /"lowPrice":"22.00"/);
});
