import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeFiscalResult, requestFiscalCancellation, reviewedFiscalPayload } from "../src/lib/fiscal/focus";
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

test("cancelamento usa DELETE em homologação e trata retorno incerto", async (t) => {
  const id = "c5a8b078-eb2f-4402-bd2e-60d7d38579db";
  const reason = "Cancelamento de documento fictício";
  const responses = [
    Response.json({ status: "cancelado" }),
    Response.json({ status: "erro_cancelamento" }, { status: 422 }),
    new Response(null, { status: 502 }),
  ];
  const fetchMock = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://homologacao.focusnfe.com.br/v2/nfe/" + id.replaceAll("-", ""));
    assert.equal(init.method, "DELETE");
    assert.deepEqual(JSON.parse(String(init.body)), { justificativa: reason });
    return responses.shift()!;
  });
  assert.equal(await requestFiscalCancellation("token-ficticio", "nfe", id, reason), "cancelled");
  assert.equal(await requestFiscalCancellation("token-ficticio", "nfe", id, reason), "rejected");
  assert.equal(await requestFiscalCancellation("token-ficticio", "nfe", id, reason), "checking");
  assert.equal(fetchMock.mock.callCount(), 3);
});
