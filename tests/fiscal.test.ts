import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeFiscalResult, reviewedFiscalPayload } from "../src/lib/fiscal/focus";
import { fiscalXmlMatchesBuyer } from "../src/lib/fiscal/xml";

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

test("verifica o CPF do destinatário e rejeita XML inválido", () => {
  const bytes = (value: string) => new TextEncoder().encode(value);
  const doc = '<nfe:dest xmlns:nfe="http://www.portalfiscal.inf.br/nfe"><nfe:CPF>52998224725</nfe:CPF></nfe:dest>';
  assert.equal(fiscalXmlMatchesBuyer(bytes(doc), "529.982.247-25"), true);
  assert.equal(fiscalXmlMatchesBuyer(bytes(doc), "11111111111"), false);
  assert.equal(fiscalXmlMatchesBuyer(bytes("<emit><CPF>52998224725</CPF></emit>"), "52998224725"), false);
  assert.equal(fiscalXmlMatchesBuyer(bytes("<dest><CPF>52998224725</CPF>"), "52998224725"), false);
});
