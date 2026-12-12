import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { bunnyPlayerUrl } from "../src/lib/courses/bunny";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { merchantGtin, merchantItem } from "../src/lib/catalog/merchant-format";
import { isValidCPF } from "../src/lib/validators";
import { installments, pixPrice } from "../src/lib/format";
import { shippingFor } from "../src/lib/shipping";
import { buildBrCode } from "../src/lib/payments/brcode";
import { verifyMercadoPagoSignature } from "../src/lib/payments/mercadopago";
import { productSupplierSchema, supplierSchema } from "../src/lib/suppliers";
import { buildGa4Purchase, ga4Purchase, ga4Settings, sendGa4Event } from "../src/lib/analytics/ga4";
import { buildMetaPurchase, metaBrowser, metaPurchase, metaSettings, sendMetaPurchase } from "../src/lib/analytics/meta";
import { pixelFramePolicy, pixelFrameScript } from "../src/lib/analytics/pixel-frame";
import { pixelOrigins, pixelSettings } from "../src/lib/analytics/pixels";

test("GA4 envia compra com identificador estável, preço líquido e frete separado", async (t) => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    GA4_PURCHASE_ENABLED: "1", GA4_MEASUREMENT_ID: "G-TEST1234", GA4_API_SECRET: "fixture",
    GA4_CLIENT_ID_SECRET: "segredo-apenas-para-teste-sem-provedor",
  };
  const settings = ga4Settings(env)!;
  assert.ok(settings);
  assert.equal(ga4Settings({ ...env, GA4_PURCHASE_ENABLED: "0" }), null);
  const input = ga4Purchase.parse({
    visitor: "e94a53e2-5a06-41b2-98c8-9e53faddf61c", order_id: "b0dcc459-c907-4fdf-bce3-8e3205a1551f",
    event_key: "f453a7ba-3cb9-4dc8-bae8-54f3e9c3326c",
    paid_at: "2026-11-30T14:00:00+00:00", subtotal_cents: 2250, discount_cents: 250, shipping_cents: 900,
    items: [{ item_id: "ba229fec-1ae3-4e42-9200-ae1700a608ae", quantity: 2, unit_price_cents: 1125 }],
    customer: { email: "fixture@example.com" },
  });
  const payload = buildGa4Purchase(input, settings.pseudonymKey);
  assert.deepEqual(payload, buildGa4Purchase(input, settings.pseudonymKey));
  assert.match(payload.client_id, /^\d+\.\d+$/);
  assert.ok(!JSON.stringify(payload).includes(input.visitor));
  assert.ok(!JSON.stringify(payload).includes(input.order_id));
  assert.ok(!JSON.stringify(payload).includes("fixture@example.com"));
  assert.deepEqual(payload.events, [{
    name: "purchase", params: {
      transaction_id: input.event_key, currency: "BRL", value: 20, shipping: 9,
      items: [{ item_id: input.items[0].item_id, quantity: 2, price: 10 }],
    },
  }]);
  assert.deepEqual(payload.consent, { ad_user_data: "DENIED", ad_personalization: "DENIED" });

  const collector = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  assert.equal(await sendGa4Event(payload, settings), "sent");
  const [url, options] = collector.mock.calls[0].arguments;
  assert.equal(String(url), "https://www.google-analytics.com/mp/collect?measurement_id=G-TEST1234&api_secret=fixture");
  assert.equal(options?.redirect, "error");
  assert.deepEqual(JSON.parse(String(options?.body)), payload);
  collector.mock.mockImplementation(async () => new Response(null, { status: 400 }));
  assert.equal(await sendGa4Event(payload, settings), "failed");
  collector.mock.mockImplementation(async () => { throw new Error("network unavailable"); });
  assert.equal(await sendGa4Event(payload, settings), "retry");
});

test("Meta confirma compras com id estável e usa apenas metadados de marketing permitidos", async (t) => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    META_CONVERSIONS_ENABLED: "1", META_PIXEL_ID: "12345678", META_CONVERSIONS_TOKEN: "token-fixture",
    META_EXTERNAL_ID_SECRET: "segredo-apenas-para-teste-sem-provedor",
    META_TEST_EVENT_CODE: "TEST12345", NEXT_PUBLIC_SITE_URL: "https://example.com/?email=fixture",
  };
  const settings = metaSettings(env)!;
  assert.ok(settings);
  assert.equal(metaSettings({ ...env, META_CONVERSIONS_ENABLED: "0" }), null);
  const visitor = "e94a53e2-5a06-41b2-98c8-9e53faddf61c";
  assert.equal(metaBrowser(visitor, null), undefined);
  const browser = metaBrowser(visitor, "fixture-agent", "fb.2.1796073200000.12345", "email@example.org")!;
  assert.equal(browser.fbc, undefined);
  const purchase = metaPurchase.parse({
    visitor, order_id: "b0dcc459-c907-4fdf-bce3-8e3205a1551f",
    event_key: "f453a7ba-3cb9-4dc8-bae8-54f3e9c3326c",
    paid_at: "2026-11-30T14:00:00+00:00", subtotal_cents: 2250, discount_cents: 250, shipping_cents: 900,
    items: [{ item_id: "ba229fec-1ae3-4e42-9200-ae1700a608ae", quantity: 2, unit_price_cents: 1125 }],
    user_agent: browser.userAgent, fbp: browser.fbp, fbc: null,
    customer: { email: "fixture@example.com" },
  });
  const payload = buildMetaPurchase(purchase, settings);
  assert.deepEqual(payload, buildMetaPurchase(purchase, settings));
  const event = payload.data[0];
  assert.equal(payload.test_event_code, "TEST12345");
  assert.equal(event.event_name, "Purchase");
  assert.equal(event.event_id, purchase.event_key);
  assert.equal(event.event_source_url, "https://example.com/checkout");
  assert.match(event.user_data.external_id[0], /^[a-f0-9]{64}$/);
  assert.equal(event.user_data.fbp, browser.fbp);
  assert.deepEqual(event.custom_data, {
    currency: "BRL", value: 29, content_type: "product", contents: [{ id: purchase.items[0].item_id, quantity: 2 }],
  });
  assert.ok(!JSON.stringify(payload).includes("fixture@example.com"));
  const collector = t.mock.method(globalThis, "fetch", async () => Response.json({ events_received: 1 }));
  assert.equal(await sendMetaPurchase(payload, settings), "sent");
  const [url, options] = collector.mock.calls[0].arguments;
  assert.equal(String(url), "https://graph.facebook.com/v25.0/12345678/events");
  assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer token-fixture");
  collector.mock.mockImplementation(async () => Response.json({ events_received: 0 }));
  assert.equal(await sendMetaPurchase(payload, settings), "failed");
  collector.mock.mockImplementation(async () => { throw new Error("delivery uncertain"); });
  assert.equal(await sendMetaPurchase(payload, settings), "failed");
});

test("pixels isolados só carregam os provedores para um evento válido da loja", () => {
  assert.equal(pixelOrigins("https://loja.example", "https://loja.example"), null);
  assert.equal(pixelOrigins("https://loja.example/path", "https://pixels.example"), null);
  const settings = pixelSettings({
    NODE_ENV: "test", NEXT_PUBLIC_SITE_URL: "https://loja.example", NEXT_PUBLIC_MARKETING_FRAME_ORIGIN: "https://pixels.example",
    META_BROWSER_PIXEL_ENABLED: "1", META_PIXEL_ID: "12345678",
    TIKTOK_BROWSER_PIXEL_ENABLED: "1", TIKTOK_PIXEL_ID: "A123456789",
  })!;
  const parent = {};
  const scripts: string[] = [];
  type Message = { source: object; origin: string; data: unknown };
  let receive: (input: Message) => void = () => {};
  const window = {
    addEventListener(_event: string, listener: (input: Message) => void) { receive = listener; },
    fbq: undefined as { queue: unknown[][] } | undefined,
    ttq: undefined as unknown[][] | undefined,
  };
  runInNewContext(pixelFrameScript(settings), {
    parent, window, document: { createElement: () => ({}), head: { append: (script: { src: string }) => scripts.push(script.src) } },
  });
  const data = {
    event: "add_to_cart", value: 25, items: [{ item_id: "ba229fec-1ae3-4e42-9200-ae1700a608ae", quantity: 2, price: 12.5 }],
  };
  receive({ source: parent, origin: "https://estranho.example", data });
  receive({ source: {}, origin: settings.shop, data });
  receive({ source: parent, origin: settings.shop, data: { ...data, event: "constructor" } });
  receive({ source: parent, origin: settings.shop, data: { ...data, items: [{ item_id: "person@example.com" }] } });
  assert.equal(scripts.length, 0);
  receive({ source: parent, origin: settings.shop, data });
  receive({ source: parent, origin: settings.shop, data: { ...data, event: "begin_checkout" } });
  assert.equal(scripts.length, 2);
  assert.equal(window.fbq?.queue[2][2], "AddToCart");
  assert.equal(window.fbq?.queue[3][2], "InitiateCheckout");
  assert.equal(window.ttq?.[0][1], "AddToCart");
  assert.equal(window.ttq?.[1][1], "InitiateCheckout");
  const id = "f453a7ba-3cb9-4dc8-bae8-54f3e9c3326c";
  receive({ source: parent, origin: settings.shop, data: { ...data, event: "purchase", provider: "meta", event_id: id } });
  assert.equal(window.fbq?.queue[4][2], "Purchase");
  assert.equal((window.fbq?.queue[4][4] as { eventID?: string }).eventID, id);
  assert.equal(window.ttq?.length, 2);
  receive({ source: parent, origin: settings.shop, data: { ...data, event: "purchase", provider: "tiktok", event_id: id } });
  assert.equal(window.ttq?.[2][1], "Purchase");
  assert.equal((window.ttq?.[2][3] as { event_id?: string }).event_id, id);
  assert.equal(window.fbq?.queue.length, 5);
  assert.match(pixelFramePolicy(settings, "fixture"), /frame-ancestors https:\/\/loja\.example/);
});

test("CPF confere os dígitos verificadores", () => {
  assert.equal(isValidCPF("529.982.247-25"), true);
  for (const cpf of ["52998224726", "11111111111", "123"]) assert.equal(isValidCPF(cpf), false);
});
test("parcelas respeitam o mínimo e o máximo", () => {
  assert.deepEqual(installments(1999), { count: 1, value: 1999 });
  assert.deepEqual(installments(2001), { count: 2, value: 1001 });
  assert.deepEqual(installments(13000), { count: 12, value: 1084 });
});
test("Pix arredonda o desconto para centavos", () => {
  assert.equal(pixPrice(999), 949);
  assert.equal(pixPrice(10), 10);
});
test("frete grátis começa em R$ 199", () => {
  assert.equal(shippingFor(19899), 1990);
  assert.equal(shippingFor(19900), 0);
});
test("BR Code contém o valor e o CRC esperado", () => {
  const code = buildBrCode({ key: "pix@example.com", name: "Cazé", city: "Fortaleza", amountCents: 1234, txid: "A-1" });
  assert.equal(code, "00020126370014br.gov.bcb.pix0115pix@example.com520400005303986540512.345802BR5904CAZE6009FORTALEZA62060502A163048F03");
});
test("Mercado Pago verifica assinatura e rejeita dados divergentes", () => {
  const old = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const deployment = process.env.VERCEL_ENV;
  try {
    process.env.MERCADOPAGO_WEBHOOK_SECRET = "segredo-apenas-para-teste";
    const hash = createHmac("sha256", process.env.MERCADOPAGO_WEBHOOK_SECRET)
      .update("id:abc;request-id:req-123;ts:1700000000;").digest("hex");
    const opts = { xSignature: `ts=1700000000,v1=${hash}`, xRequestId: "req-123", dataId: "ABC" };
    assert.equal(verifyMercadoPagoSignature(opts), true);
    assert.equal(verifyMercadoPagoSignature({ ...opts, dataId: "outro" }), false);
    assert.equal(verifyMercadoPagoSignature({ ...opts, xSignature: null }), false);
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    process.env.VERCEL_ENV = "production";
    assert.equal(verifyMercadoPagoSignature(opts), false);
  } finally {
    if (old === undefined) delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    else process.env.MERCADOPAGO_WEBHOOK_SECRET = old;
    if (deployment === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = deployment;
  }
});

test("valida o canal do fornecedor e converte as condições comerciais", () => {
  assert.equal(supplierSchema.safeParse({ name: "Fornecedor", dispatch_channel: "email", order_email: "" }).success, false);
  assert.equal(supplierSchema.parse({ name: "Fornecedor", dispatch_channel: "spreadsheet", order_email: "" }).order_email, null);
  const terms = { supplier_id: "905bc3c6-4ddc-4a88-adc6-060761418a5f", supplier_sku: " ABC-10 ", unit_cost_cents: "28,75", dispatch_days: "3", target_margin_bps: "25,50" };
  assert.deepEqual(productSupplierSchema.parse(terms), {
    supplier_id: terms.supplier_id, supplier_sku: "ABC-10", unit_cost_cents: 2875, dispatch_days: 3, target_margin_bps: 2550,
  });
  assert.equal(productSupplierSchema.safeParse({ ...terms, target_margin_bps: "100,01" }).success, false);
});

test("assina somente IDs de vídeo válidos no domínio do Bunny Stream", () => {
  const id = "905bc3c6-4ddc-4a88-adc6-060761418a5f";
  const env = { BUNNY_STREAM_LIBRARY_ID: "123", BUNNY_STREAM_EMBED_KEY: "chave-ficticia" };
  const video = new URL(bunnyPlayerUrl(id, env, 1_000_000)!);
  assert.equal(video.origin, "https://player.mediadelivery.net");
  assert.equal(video.pathname, "/embed/123/" + id);
  assert.equal(video.searchParams.get("expires"), "1900");
  assert.equal(video.searchParams.get("token"), createHash("sha256").update("chave-ficticia" + id + "1900").digest("hex"));
  assert.equal(bunnyPlayerUrl("inválido", env), null);
});

test("feed oferece preço e disponibilidade reais e protege a formatação", () => {
  const row = { id: "123", slug: "camera", title: "Câmera & tripé", description: "Uma foto <privada>", image_url: "https://img.example/camera.webp",
    price_cents: 1290, stock: 0, brand: "Marca", condition: "new" as const, gtin: "4006381333931" };
  const xml = merchantItem(row, "google", "https://loja.example", row.image_url);
  assert.match(xml, /Câmera &amp; tripé/);
  assert.match(xml, /<g:price>12.90 BRL<\/g:price>/);
  assert.match(xml, /<g:availability>out_of_stock<\/g:availability>/);
  assert.match(xml, /<g:gtin>4006381333931<\/g:gtin>/);
  assert.equal(merchantItem(row, "meta", "https://loja.example", row.image_url), "");
  assert.equal(merchantGtin("4006381333932"), false);
});
