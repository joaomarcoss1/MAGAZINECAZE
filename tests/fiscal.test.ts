import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeFiscalResult, reviewedFiscalPayload } from "../src/lib/fiscal/focus";

test("valida o emitente por modelo fiscal e trata estados retornados pela Focus", () => {
  const cnpj = "12345678000195";
  const local = { prestador: { cnpj: "12.345.678/0001-95" } };
  assert.deepEqual(reviewedFiscalPayload("nfse", local, cnpj), local);
  assert.deepEqual(reviewedFiscalPayload("nfe", { cnpj_emitente: cnpj }, cnpj), { cnpj_emitente: cnpj });
  assert.equal(reviewedFiscalPayload("nfsen", local, cnpj), null);
  assert.deepEqual(normalizeFiscalResult({ status: "autorizado", numero: 10 }), { status: "authorized", number: "10" });
  assert.deepEqual(normalizeFiscalResult({ status: "erro_autorizacao" }), { status: "rejected", number: null });
  assert.deepEqual(normalizeFiscalResult({ status: "inesperado" }), { status: "review", number: null });
});
