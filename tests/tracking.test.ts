import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { readTrackingBody, verifyTrackingSignature } from "../src/lib/shipping/tracking-webhook";

test("verifica a assinatura sobre os bytes exatos da requisição", () => {
  const raw = Buffer.from('{ "event":"order.posted", "contexto":"São Paulo" }');
  const signature = createHmac("sha256", "segredo-local").update(raw).digest("base64");
  assert.equal(verifyTrackingSignature(raw, signature, "segredo-local"), true);
  assert.equal(verifyTrackingSignature(raw, signature, "segredo-diferente"), false);
  assert.equal(verifyTrackingSignature(Buffer.concat([raw, Buffer.from("\n")]), signature, "segredo-local"), false);
  assert.equal(verifyTrackingSignature(raw, "", "segredo-local"), false);
});

test("limita o corpo antes de armazená-lo por inteiro", async () => {
  const path = "http://localhost/api/webhooks/melhorenvio";
  const body = new Uint8Array(16_384);
  const options = { method: "POST", body };
  assert.equal((await readTrackingBody(new Request(path, options)))?.byteLength, body.byteLength);
  assert.equal(await readTrackingBody(new Request(path, { ...options, body: new Uint8Array(16_385) })), null);
});
