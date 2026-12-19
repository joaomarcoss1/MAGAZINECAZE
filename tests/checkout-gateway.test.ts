import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cancelMercadoPagoPayment, cardAttemptBucket, createBrickPayment, mercadoPagoProvider,
  refundMercadoPagoPayment, searchMercadoPagoPayments,
} from "../src/lib/payments/mercadopago";
import { observePaymentResponse } from "../src/lib/payments/telemetry";
import { orderFixture } from "./fixtures/order";

const payment = {
  id: 42, status: "approved", external_reference: orderFixture.id, transaction_amount: 30,
  transaction_amount_refunded: 0, currency_id: "BRL", payment_method_id: "pix", payment_type_id: "bank_transfer",
};

test("gateway usa o total do pedido, distribui o desconto e mantém chaves idempotentes", async (t) => {
  const answers = [
    Response.json({ id: 42, point_of_interaction: { transaction_data: { qr_code: "fixture-pix", qr_code_base64: "fixture-image" } } }),
    Response.json({ id: "pref-teste", init_point: "https://example.test/checkout" }),
    Response.json({ ...payment, three_ds_info: { external_resource_url: "https://example.test/3ds", creq: "fixture-3ds" } }),
  ];
  const provider = t.mock.method(globalThis, "fetch", async () => {
    const answer = answers.shift();
    assert.ok(answer, "Resposta simulada esgotada");
    return answer;
  });
  const pix = await mercadoPagoProvider.createPix(orderFixture);
  assert.equal(pix.paymentId, "42");
  assert.equal(pix.qrCode, "fixture-pix");
  assert.equal(pix.expiresAt, orderFixture.reservationEndsAt);
  const pref = await mercadoPagoProvider.createCardCheckout(orderFixture);
  assert.equal(pref.checkoutUrl, "https://example.test/checkout");
  const brick = await createBrickPayment(orderFixture, { token: "fixture-token", payment_method_id: "visa", installments: 1 });
  assert.deepEqual(brick.challenge, { externalResourceURL: "https://example.test/3ds", creq: "fixture-3ds" });

  const calls = provider.mock.calls.map(({ arguments: [input, init] }) => ({
    url: String(input), key: new Headers(init?.headers).get("X-Idempotency-Key"), body: JSON.parse(String(init?.body)),
  }));
  assert.equal(calls[0].url, "https://api.mercadopago.com/v1/payments");
  assert.equal(calls[0].key, "pix-" + orderFixture.id);
  assert.equal(calls[0].body.transaction_amount, 30);
  assert.equal(calls[0].body.external_reference, orderFixture.id);
  assert.equal(calls[1].key, "pref-" + orderFixture.id);
  assert.deepEqual(calls[1].body.items.map((item: { unit_price: number }) => item.unit_price), [9, 12]);
  assert.equal(calls[1].body.shipments.cost, 9);
  assert.equal(calls[2].key, "card-" + orderFixture.id);
  assert.equal(calls[2].body.transaction_amount, 30);
});

test("busca, reembolso e cancelamento usam respostas e valores confirmados pelo gateway", async (t) => {
  const responses = [
    Response.json(payment),
    Response.json({ results: [{ ...payment, status: "charged_back", transaction_amount_refunded: 3.21 },
      { ...payment, status: "approved", external_reference: "outro-pedido" }] }),
    Response.json({ status: "cancelled" }),
    Response.json({ status: "approved" }),
    new Response(null, { status: 500 }),
    Response.json({ first_six_digits: "123456", last_four_digits: "4321", expiration_month: 8, expiration_year: 2031 }),
    Response.json({ first_six_digits: "123456", last_four_digits: "4321" }),
  ];
  const requests = t.mock.method(globalThis, "fetch", async () => {
    const response = responses.shift();
    assert.ok(response, "Resposta simulada esgotada");
    return response;
  });
  assert.equal((await mercadoPagoProvider.getPayment("42")).totalCents, 3000);
  const history = await searchMercadoPagoPayments(orderFixture.id);
  assert.equal(history.length, 1);
  assert.equal(history[0].status, "refunded");
  assert.equal(history[0].refundedCents, 321);
  await cancelMercadoPagoPayment("42");
  await refundMercadoPagoPayment("42", 321, "reembolso-deterministico");
  await assert.rejects(mercadoPagoProvider.getPayment("42"), /HTTP 500/);
  assert.equal(await cardAttemptBucket("fixture"), "123456:4321:8:2031");
  await assert.rejects(cardAttemptBucket("incompleto"), /metadados/);

  const [, search, cancellation, refund] = requests.mock.calls.map((call) => call.arguments);
  assert.equal(new URL(String(search[0])).searchParams.get("external_reference"), orderFixture.id);
  assert.equal(cancellation[1]?.method, "PUT");
  assert.deepEqual(JSON.parse(String(cancellation[1]?.body)), { status: "cancelled" });
  assert.equal(new Headers(refund[1]?.headers).get("X-Idempotency-Key"), "reembolso-deterministico");
  assert.deepEqual(JSON.parse(String(refund[1]?.body)), { amount: 3.21 });
});

test("bloqueios intencionais do piloto preservam o HTTP e não acionam o log de falha", async (t) => {
  const errors = t.mock.method(console, "error", (message: string) => { assert.equal(typeof message, "string"); });
  const paused = await observePaymentResponse("checkout", async (trace) => {
    trace.access = "paused";
    return new Response(null, { status: 503 });
  });
  assert.equal(paused.status, 503);
  assert.equal(errors.mock.callCount(), 0);

  const unavailable = await observePaymentResponse("checkout", async () => new Response(null, { status: 503 }));
  assert.equal(unavailable.status, 503);
  assert.equal(errors.mock.callCount(), 1);
  assert.equal(JSON.parse(String(errors.mock.calls[0].arguments[0])).outcome, "error");

  const invited = await observePaymentResponse("checkout", async (trace) => {
    trace.access = "invitation_required";
    return new Response(null, { status: 403 });
  });
  assert.equal(invited.status, 403);
  assert.equal(errors.mock.callCount(), 1);
});
