import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { bunnyPlayerUrl } from "../src/lib/courses/bunny";
import { test } from "node:test";
import { merchantGtin, merchantItem } from "../src/lib/catalog/merchant-format";
import { isValidCPF } from "../src/lib/validators";
import { installments, pixPrice } from "../src/lib/format";
import { shippingFor } from "../src/lib/shipping";
import { buildBrCode } from "../src/lib/payments/brcode";
import { verifyMercadoPagoSignature } from "../src/lib/payments/mercadopago";
import { productSupplierSchema, supplierSchema } from "../src/lib/suppliers";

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
