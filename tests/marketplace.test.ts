import assert from "node:assert/strict";
import { test } from "node:test";
import { sellerApplication, sellerProduct, sellerSlug } from "../src/lib/marketplace/sellers";
import { isValidCNPJ } from "../src/lib/validators";

const application = {
  storeName: "Loja do Zé", slug: "loja-do-ze", documentType: "cnpj", document: "11.222.333/0001-81",
  legalName: "Zé Comércio LTDA", contactEmail: "ZE@Loja.com", phone: "(85) 99999-8888", city: "Fortaleza", state: "CE", about: "", terms: "on",
};

test("CNPJ valida dígitos verificadores", () => {
  assert.equal(isValidCNPJ("11.222.333/0001-81"), true);
  assert.equal(isValidCNPJ("11222333000182"), false);
  assert.equal(isValidCNPJ("00000000000000"), false);
  assert.equal(isValidCNPJ("123"), false);
});

test("cadastro de vendedor normaliza documento, e-mail e telefone", () => {
  const parsed = sellerApplication.parse(application);
  assert.equal(parsed.document, "11222333000181");
  assert.equal(parsed.contactEmail, "ze@loja.com");
  assert.equal(parsed.phone, "85999998888");
});

test("cadastro recusa documento inválido, termos ausentes e endereço reservado", () => {
  assert.equal(sellerApplication.safeParse({ ...application, document: "11222333000182" }).success, false);
  assert.equal(sellerApplication.safeParse({ ...application, documentType: "cpf", document: "11222333000181" }).success, false);
  assert.equal(sellerApplication.safeParse({ ...application, terms: undefined }).success, false);
  assert.equal(sellerSlug.safeParse("admin").success, false);
  assert.equal(sellerSlug.safeParse("-loja").success, false);
  assert.equal(sellerSlug.safeParse("Loja Boa").success, false);
});

test("produto do vendedor converte preços e limita destaques", () => {
  const parsed = sellerProduct.parse({
    title: "Apostila PM-CE", description: "Apostila completa com exercícios comentados.", type: "fisico",
    categorySlug: "concursos", price: "49,90", compareAt: "", stock: "12", highlights: "a\n\n b \nc",
  });
  assert.equal(parsed.price, 4990);
  assert.equal(parsed.compareAt, null);
  assert.equal(parsed.stock, 12);
  assert.deepEqual(parsed.highlights, ["a", "b", "c"]);
});

test("preço “de” precisa ser maior que o preço de venda", () => {
  const base = { title: "Curso X", description: "Descrição suficientemente longa.", type: "curso", categorySlug: "enem", price: "50" };
  assert.equal(sellerProduct.safeParse({ ...base, compareAt: "40" }).success, false);
  assert.equal(sellerProduct.safeParse({ ...base, compareAt: "80" }).success, true);
  assert.equal(sellerProduct.safeParse({ ...base, price: "0,50" }).success, false);
});
