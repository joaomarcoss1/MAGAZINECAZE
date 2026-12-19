import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fiscalPayloadMatchesBuyer, focusRequest, focusSandboxRequest, focusSettings, maySubmitFiscal,
  normalizeFiscalResult, requestFiscalCancellation, reviewedFiscalPayload,
} from "../src/lib/fiscal/focus";
import { processFiscalCancellations } from "../src/lib/fiscal/cancellation";
import { downloadAuthorizedNfe, nfeMatchesAuthorization } from "../src/lib/fiscal/focus-files";
import { fiscalXmlMatchesBuyer } from "../src/lib/fiscal/xml";

test("emissão assistida só usa o endpoint de produção com configuração explícita", async (t) => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "production", VERCEL_ENV: "production", FOCUS_NFE_MODE: "production",
    FOCUS_NFE_PRODUCTION_TOKEN: "token-fixture", FOCUS_NFE_PRODUCTION_CNPJ: "12345678000195",
    NEXT_PUBLIC_COMPANY_CNPJ: "12.345.678/0001-95",
  };
  assert.equal(focusSettings({ ...env, VERCEL_ENV: "preview" }), null);
  assert.equal(focusSettings({ ...env, VERCEL_ENV: "preview", APP_ENV: "production" }), null);
  assert.equal(focusSettings({ ...env, NEXT_PUBLIC_COMPANY_CNPJ: "12345678000295" }), null);
  assert.equal(focusSettings({ ...env, FOCUS_NFE_PRODUCTION_TOKEN: "" }), null);
  const settings = focusSettings(env)!;
  assert.equal(settings.environment, "production");
  const issuer = "12345678000195";
  const cpf = "52998224725";
  const data = { cnpj_emitente: issuer, cpf_destinatario: cpf };
  assert.equal(fiscalPayloadMatchesBuyer("nfe", data, "529.982.247-25"), true);
  assert.equal(fiscalPayloadMatchesBuyer("nfse", { tomador: { cpf } }, cpf), true);
  assert.equal(fiscalPayloadMatchesBuyer("nfsen", { cpf_tomador: cpf }, "11111111111"), false);
  const outbound = t.mock.method(globalThis, "fetch", async () => Response.json({ status: "processando_autorizacao" }));
  const result = await focusRequest(settings.environment, settings.token, "nfe", "a8bf2d52-671e-45a5-97c0-000000000000", data);
  assert.equal(result?.status, "processing");
  const [url, options] = outbound.mock.calls[0].arguments;
  assert.equal(String(url), "https://api.focusnfe.com.br/v2/nfe?ref=a8bf2d52671e45a597c0000000000000");
  assert.equal(options?.redirect, "error");
  assert.deepEqual(JSON.parse(String(options?.body)), data);
});

test("emissão em produção consulta submissões pendentes sem repetir envio incerto", () => {
  assert.equal(maySubmitFiscal("production", "paid", "queued"), true);
  assert.equal(maySubmitFiscal("production", "paid", "processing"), false);
  assert.equal(maySubmitFiscal("production", "refunded", "queued"), false);
  assert.equal(maySubmitFiscal("production", "paid", "queued", "authorized"), false);
  assert.equal(maySubmitFiscal("production", "paid", "queued", "rejected"), true);
  assert.equal(maySubmitFiscal("sandbox", "paid", "processing"), true);
});

for (const environment of ["sandbox", "production"] as const) {
  test("fila fiscal limita o envio e trata revisões em " + environment, async (t) => {
    const id = "a8bf2d52-671e-45a5-97c0-000000000000";
    const repeatedId = "a8bf2d52-671e-45a5-97c0-000000000001";
    const reviewId = "a8bf2d52-671e-45a5-97c0-000000000002";
    const paidId = "a8bf2d52-671e-45a5-97c0-000000000003";
    const wrongRef = "a8bf2d52-671e-45a5-97c0-000000000004";
    const account = "12345678000195";
    const production = environment === "production";
    const base = { order_id: id, environment, provider_number: "7", kind: "nfe", payload: { cnpj_emitente: "12345678000195" }, cancel_reason: "Cancelamento homologado na fila de teste" };
    const rows = [
      { ...base, id, cancel_sent_at: null, cancel_attempts: 1 },
      { ...base, id: repeatedId, cancel_sent_at: "2026-11-29", cancel_attempts: 2 },
      { ...base, id: reviewId, payload: { cnpj_emitente: "12345678000295" }, cancel_sent_at: null, cancel_attempts: 6 },
    ];
    if (production) {
      rows.push({ ...base, id: paidId, order_id: paidId, cancel_sent_at: null, cancel_attempts: 6 });
      rows.push({ ...base, id: wrongRef, cancel_sent_at: null, cancel_attempts: 6 });
    }
    const updates: Array<{ id?: string; fields: Record<string, unknown> }> = [];
    const db = {
      rpc: async (name: string, args: { p_environment: string }) => {
        assert.equal(name, "claim_fiscal_cancellations_in");
        assert.equal(args.p_environment, environment);
        return { data: rows };
      },
      from: (table: string) => ({
        select: () => ({ eq: (_key: string, orderId: string) => ({
          single: async () => {
            assert.equal(table, "orders");
            return { data: { status: orderId === paidId ? "paid" : "refunded" }, error: null };
          },
        }) }),
        update(fields: Record<string, unknown>) {
          const update: (typeof updates)[number] = { fields };
          updates.push(update);
          const query = {
            eq(column: string, value: string) { if (column === "id") update.id = value; return query; },
            is: () => query,
            select: () => query,
            maybeSingle: async () => ({ data: { id }, error: null }),
            then: (resolve: (result: { error: null }) => void) => resolve({ error: null }),
          };
          return query;
        },
      }),
    } as unknown as Parameters<typeof processFiscalCancellations>[0];
    const fetcher = t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      assert.ok(url.startsWith(production ? "https://api.focusnfe.com.br/v2/nfe/" : "https://homologacao.focusnfe.com.br/v2/nfe/"));
      const ref = url.split("/").at(-1);
      return Response.json({
        ref: ref === wrongRef.replaceAll("-", "") ? "outro-documento" : ref, cnpj_emitente: account, numero: "7",
        status: init?.method === "DELETE" || url.endsWith(repeatedId.replaceAll("-", "")) ? "cancelado" : "autorizado",
      });
    });
    const outcome = await processFiscalCancellations(db, { token: "fixture", environment, account });
    assert.deepEqual(outcome, production ? { checked: 5, failures: 3 } : { checked: 3, failures: 1 });
    assert.deepEqual(fetcher.mock.calls.map(({ arguments: [, init] }) => init?.method),
      production ? ["GET", "DELETE", "GET", "GET", "GET"] : ["GET", "DELETE", "GET"]);
    assert.equal(updates.find((entry) => entry.id === id && entry.fields.status)?.fields.status, "cancelled");
    assert.equal(updates.find((entry) => entry.id === repeatedId)?.fields.status, "cancelled");
    assert.deepEqual(updates.find((entry) => entry.id === reviewId)?.fields, { cancel_status: "review" });
    if (production) {
      assert.deepEqual(updates.find((entry) => entry.id === paidId)?.fields, { cancel_status: "review" });
      assert.deepEqual(updates.find((entry) => entry.id === wrongRef)?.fields, { cancel_status: "review" });
    }
    fetcher.mock.mockImplementation(async () => new Response(null, { status: 404 }));
    assert.equal(await focusSandboxRequest("fixture", "nfe", id), null);
  });
}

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
  assert.equal(await requestFiscalCancellation("sandbox", "token-ficticio", "nfe", id, reason), "cancelled");
  assert.equal(await requestFiscalCancellation("sandbox", "token-ficticio", "nfe", id, reason), "rejected");
  assert.equal(await requestFiscalCancellation("sandbox", "token-ficticio", "nfe", id, reason), "checking");
  assert.equal(fetchMock.mock.callCount(), 3);
});

test("consulta NF-e autorizada e aceita somente os arquivos da nota em produção", async (t) => {
  const id = "a8bf2d52-671e-45a5-97c0-000000000000";
  const account = "12345678000195";
  const key = "9".repeat(44);
  const root = "/arquivos/" + account + "/202612/";
  const metadata = {
    status: "autorizado", cnpj_emitente: account, ref: id.replaceAll("-", ""), numero: "7",
    chave_nfe: "NFe" + key, caminho_xml_nota_fiscal: root + "XMLs/" + key + "-nfe.xml",
    caminho_danfe: root + "DANFEs/" + key + ".pdf",
  };
  const xml = '<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe>' +
    '<ide><tpAmb>1</tpAmb><nNF>7</nNF></ide><emit><CNPJ>' + account + '</CNPJ></emit>' +
    '<dest><CPF>52998224725</CPF></dest></infNFe></NFe><protNFe><infProt>' +
    '<tpAmb>1</tpAmb><chNFe>' + key + '</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>';
  const fetch = t.mock.method(globalThis, "fetch", async (url: string, options?: RequestInit) => {
    assert.equal(options?.redirect, "error");
    if (url.includes("/v2/nfe/")) return Response.json(metadata);
    return new Response(url.endsWith(".pdf") ? "%PDF-fixture" : xml);
  });
  const result = await downloadAuthorizedNfe("test", account, id);
  assert.equal(result?.number, "7");
  assert.equal(result?.pdf.toString(), "%PDF-fixture");
  assert.equal(result?.xml.toString(), xml);
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url] }) => url), [
    "https://api.focusnfe.com.br/v2/nfe/" + metadata.ref,
    "https://api.focusnfe.com.br" + metadata.caminho_danfe,
    "https://api.focusnfe.com.br" + metadata.caminho_xml_nota_fiscal,
  ]);
  assert.equal(nfeMatchesAuthorization(Buffer.from(xml.replace("<tpAmb>1", "<tpAmb>2")), key, account, "7"), false);
  assert.equal(nfeMatchesAuthorization(Buffer.from(xml.replace("<nNF>7</nNF>", "<nNF>7</nNF><nNF>7</nNF>")), key, account, "7"), false);
  assert.equal(nfeMatchesAuthorization(Buffer.from(xml), "8".repeat(44), account, "7"), false);
  assert.equal(nfeMatchesAuthorization(Buffer.from("<!DOCTYPE nfeProc>" + xml), key, account, "7"), false);

  for (const path of ["//invalid.example/" + key + ".pdf", root + "../" + key + ".pdf", root + "wrong.pdf"]) {
    fetch.mock.resetCalls();
    metadata.caminho_danfe = path;
    assert.equal(await downloadAuthorizedNfe("test", account, id), null);
    assert.equal(fetch.mock.callCount(), 1);
  }
});
