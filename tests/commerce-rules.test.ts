import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutSchema } from "../src/lib/validators";
import { affiliateCode } from "../src/lib/affiliate";
import { campaign } from "../src/lib/campaign";
import { cookiePolicyVersion, readConsent, storeConsent } from "../src/lib/cookie-consent";
import { discountPercent, formatBRL, formatDate, slugify } from "../src/lib/format";
import { adminCatalogParams, adminCatalogQuery } from "../src/lib/catalog/admin-query";
import { productCardData } from "../src/lib/catalog/product-display";
import { isStaffRole, roleHasArea } from "../src/lib/staff-roles";
import { supplierOrderFields, type SupplierOrderItem } from "../src/lib/supplier-orders";
import { adminOrderFilters, adminOrderParams, orderFilterBounds, parseOrderSearch } from "../src/lib/orders/admin-filters";
import { createOrderSearchToken, readOrderSearchToken } from "../src/lib/orders/admin-search-token";
import { signCardSession, validCardSession } from "../src/lib/payments/card-session";
import { mockProvider } from "../src/lib/payments/mock";
import { orderFixture } from "./fixtures/order";

test("checkout normaliza dados e recusa linhas repetidas", () => {
  const line = { id: orderFixture.items[0].productId, quantity: 2 };
  const input = {
    items: [line], method: "pix", coupon: " novo_15 ", address: { ...orderFixture.shippingAddress, cep: "60000-000", state: "ce" },
    customer: { ...orderFixture.customer, email: " Fixture@Example.COM ", phone: "(85) 91234-5678" },
  };
  const result = checkoutSchema.parse(input);
  assert.equal(result.customer.email, "fixture@example.com");
  assert.equal(result.customer.phone, "85912345678");
  assert.equal(result.address?.cep, "60000000");
  assert.equal(result.address?.state, "CE");
  assert.equal(result.coupon, "NOVO_15");
  assert.equal(checkoutSchema.safeParse({ ...input, items: [line, { ...line, quantity: 1 }] }).success, false);
  assert.equal(checkoutSchema.safeParse({ ...input, items: [{ ...line, quantity: 11 }] }).success, false);
});

test("campanha, indicação e consentimento exigem dados válidos", () => {
  assert.deepEqual(campaign.parse({ source: " Facebook ", medium: "CPC" }), { source: "facebook", medium: "cpc" });
  assert.equal(campaign.safeParse({ source: "site", extra: true }).success, false);
  assert.equal(affiliateCode.parse(" abc_12 "), "ABC_12");
  assert.equal(affiliateCode.safeParse("a").success, false);
  const choice = { analytics: true, marketing: false };
  assert.deepEqual(readConsent(storeConsent(choice, 0), 1), choice);
  for (const raw of [null, "{", '{"version":"antiga"}',
    JSON.stringify({ version: cookiePolicyVersion, expires: 100, choice: { ...choice, other: true } }),
    JSON.stringify({ version: cookiePolicyVersion, expires: 100, choice: { ...choice, marketing: "false" } }),
  ]) assert.equal(readConsent(raw, 1), null);
});

test("a busca administrativa preserva filtros e limites de data", () => {
  assert.deepEqual(parseOrderSearch(" 529.982.247-25 ").data, { field: "lookup_cpf", value: "52998224725" });
  assert.deepEqual(parseOrderSearch(" CONTATO@Example.com ").data, { field: "lookup_email", value: "contato@example.com" });
  assert.deepEqual(parseOrderSearch(" cz-001 ").data, { field: "lookup_number", value: "CZ-001" });
  assert.equal(parseOrderSearch("a b").success, false);
  const filters = adminOrderFilters.parse({ status: "paid", pagina: "0", metodo: "pix", inicio: "2026-11-29", fim: "2026-11-30" });
  assert.equal(filters.pagina, 1);
  assert.deepEqual(orderFilterBounds(filters.inicio, filters.fim), {
    valid: true, from: "2026-11-29T00:00:00.000Z", before: "2026-12-01T00:00:00.000Z",
  });
  assert.equal(orderFilterBounds("2026-11-30", "2026-11-29").valid, false);
  assert.equal(adminOrderParams(filters).get("metodo"), "pix");
  assert.equal(adminOrderParams(filters).has("pagina"), false);
});

test("papéis só acessam as suas áreas e a vitrine limita os dados de cada cartão", () => {
  assert.equal(isStaffRole("admin"), true);
  assert.equal(isStaffRole("customer"), false);
  assert.equal(isStaffRole(undefined), false);
  assert.equal(roleHasArea("financeiro", "fiscal"), true);
  assert.equal(roleHasArea("financeiro", "pedidos"), false);
  assert.equal(roleHasArea("admin", "catalogo"), true);
  const query = adminCatalogQuery({ q: "Livro", tipo: "ebook", status: "draft" });
  assert.equal(adminCatalogParams(query, 2).toString(), "q=Livro&tipo=ebook&status=draft&pagina=2");
  assert.equal(adminCatalogQuery({ status: ["draft"] }).status, undefined);
  const card = {
    id: "p", slug: "livro", title: "Livro", type: "ebook" as const, priceCents: 2000, compareAtCents: null,
    coverTheme: "sol" as const, coverIcon: "book-open", imageUrl: null,
    badge: null, subtitle: "Exemplo", rating: 5, reviewsCount: 1, soldCount: 0, deliveryPath: "private/test.pdf",
  };
  assert.equal(productCardData(card).priceCents, 2000);
  assert.equal("deliveryPath" in productCardData(card), false);
});

test("sessões de cartão e consultas são vinculadas ao contexto e expiram", (t) => {
  const values = { MERCADOPAGO_WEBHOOK_SECRET: process.env.MERCADOPAGO_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY };
  t.after(() => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const search = { field: "lookup_number", value: "CZ-TESTE" } as const;
  assert.equal(signCardSession(orderFixture.id), null);
  assert.equal(createOrderSearchToken("operador", search), null);
  process.env.MERCADOPAGO_WEBHOOK_SECRET = "fixture-cartao";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-consulta";
  let now = Date.parse("2026-11-29T12:00:00Z");
  t.mock.method(Date, "now", () => now);
  const card = signCardSession(orderFixture.id)!;
  const query = createOrderSearchToken("operador", search)!;
  assert.equal(validCardSession(orderFixture.id, card), true);
  assert.equal(validCardSession("outro", card), false);
  assert.deepEqual(readOrderSearchToken("operador", query), search);
  assert.equal(readOrderSearchToken("outro", query), null);
  assert.equal(readOrderSearchToken("operador", "!"), null);
  now += 1_800_000;
  assert.equal(validCardSession(orderFixture.id, card), false);
  assert.equal(readOrderSearchToken("operador", query), null);
});

test("repasse ao fornecedor usa endereço e SKU sem levar e-mail ou CPF", () => {
  const item: SupplierOrderItem = {
    order_item_id: 5, order_id: orderFixture.id, supplier_name: "Fornecedor de teste", channel: "spreadsheet",
    recipient_email: null, supplier_sku: "TESTE-AZUL", variant_sku: null, quantity: 2,
    unit_cost_cents: 900, due_at: "2026-11-30T12:00:00Z", status: "pending", tracking_code: null, attempts: 0,
  };
  const fields = new Map(supplierOrderFields(orderFixture, item));
  assert.equal(fields.get("SKU do fornecedor"), "TESTE-AZUL");
  assert.equal(fields.get("SKU da variação na loja"), "");
  assert.equal(fields.get("CEP"), "60000000");
  assert.equal(fields.has("CPF"), false);
  assert.equal(fields.has("E-mail"), false);
  assert.throws(() => supplierOrderFields({ ...orderFixture, shippingAddress: null }, item), /Endereço/);
});

test("formatação de preços e pagamentos de demonstração preservam o valor", async () => {
  assert.match(formatBRL(12345), /^R\$\s123,45$/);
  assert.equal(discountPercent(800, 1000), 20);
  assert.equal(discountPercent(800, 800), null);
  assert.equal(slugify("  Revisão ENEM! "), "revisao-enem");
  assert.match(formatDate("2026-11-29T12:00:00Z"), /2026/);
  const pix = await mockProvider.createPix(orderFixture);
  assert.equal(pix.paymentId, "demo-pix-CZ-TESTE");
  assert.match(pix.qrCode, /30\.00/);
  assert.deepEqual(await mockProvider.createCardCheckout(orderFixture), {
    paymentId: "demo-card-CZ-TESTE", checkoutUrl: "/pedido/" + orderFixture.id + "?cartao=demo",
  });
  assert.equal((await mockProvider.getPayment("teste")).status, "pending");
});
