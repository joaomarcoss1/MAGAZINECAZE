import assert from "node:assert/strict";
import { test } from "node:test";
import { storefrontTelemetryUrl } from "../src/lib/operations/storefront-telemetry";
import { sentryIngestOrigin } from "../src/lib/operations/error-dsn";
import { keepErrorStack } from "../src/lib/operations/sentry-filter";
import { securityHeaders } from "../src/lib/security/headers";
import { limitRequest } from "../src/lib/security/limits";
import { verifyCheckoutChallenge } from "../src/lib/security/turnstile";

test("CSP permite os serviços usados e HSTS se restringe à produção", () => {
  const production = securityHeaders({
    NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
  });
  const csp = production.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
  for (const rule of ["https://db.example", "https://challenges.cloudflare.com", "frame-ancestors 'none'", "object-src 'none'"]) {
    assert.ok(csp.includes(rule));
  }
  assert.ok(!csp.includes("'unsafe-eval'"));
  assert.ok(production.some((header) => header.key === "Strict-Transport-Security"));
  assert.ok(!securityHeaders({ NODE_ENV: "test" }).some((header) => header.key === "Strict-Transport-Security"));
});

function useEnv(t: import("node:test").TestContext, env: Partial<NodeJS.ProcessEnv>) {
  const previous = process.env;
  process.env = { ...previous, ...env };
  t.after(() => { process.env = previous; });
}

test("limite responde 429 com tempo de espera e 503 quando Redis falha", async (t) => {
  useEnv(t, { UPSTASH_REDIS_REST_URL: "https://redis.example", UPSTASH_REDIS_REST_TOKEN: "test" });
  const request = new Request("https://loja.example/api/checkout");
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ result: [20, 21] }));
  assert.equal(await limitRequest(request, "checkout"), null);
  fetch.mock.mockImplementationOnce(async () => Response.json({ result: [21, 21] }));
  const denied = await limitRequest(request, "checkout");
  assert.equal(denied?.status, 429);
  assert.equal(denied?.headers.get("Retry-After"), "21");
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  assert.equal((await limitRequest(request, "checkout"))?.status, 503);
});

test("Turnstile rejeita token expirado ou repetido, ação errada e host divergente", async (t) => {
  useEnv(t, { TURNSTILE_SECRET_KEY: "test", NEXT_PUBLIC_SITE_URL: "https://loja.example" });
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ success: true, action: "checkout", hostname: "loja.example" }));
  assert.equal(await verifyCheckoutChallenge(undefined), "invalid");
  assert.equal(await verifyCheckoutChallenge("novo"), "valid");
  for (const reply of [
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: true, action: "auth", hostname: "loja.example" },
    { success: true, action: "checkout", hostname: "outro.example" },
  ]) {
    fetch.mock.mockImplementationOnce(async () => Response.json(reply));
    assert.equal(await verifyCheckoutChallenge("teste"), "invalid");
  }
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  assert.equal(await verifyCheckoutChallenge("teste"), "unavailable");
});

test("telemetria da vitrine envia somente páginas públicas e remove parâmetros", () => {
  const origin = "https://loja.example.com";
  assert.equal(storefrontTelemetryUrl("/produto/curso-enem?utm_source=busca#faq", origin), origin + "/produto/curso-enem");
  assert.equal(storefrontTelemetryUrl(origin + "/produtos?q=teste", origin), origin + "/produtos");
  assert.equal(storefrontTelemetryUrl("/pedido/123?chave=exemplo", origin), null);
  assert.equal(storefrontTelemetryUrl("/admin/fiscal", origin), null);
  assert.equal(storefrontTelemetryUrl("https://outra.example.com/produtos", origin), null);
});

test("relato de erro mantém a pilha e retira contexto do usuário e detalhes do erro", () => {
  const filtered = keepErrorStack({
    type: undefined,
    exception: { values: [{ type: "TypeError", value: "e-mail privado no erro",
      stacktrace: { frames: [
        { filename: "https://loja.example.com/_next/static/chunks/app.js?private=123", lineno: 10, vars: { cpf: "teste" } },
        { filename: "https://loja.example.com/pedido/privado", lineno: 12, context_line: "token=123" },
      ] },
    }] },
    request: { url: "https://loja.example.com/pedido/privado", headers: { Authorization: "segredo" } },
    user: { email: "comprador@example.com" },
  });
  assert.equal(filtered?.request, undefined);
  assert.equal(filtered?.user, undefined);
  assert.equal(filtered?.exception?.values?.[0].value, "Erro de aplicação");
  const frames = filtered?.exception?.values?.[0].stacktrace?.frames;
  assert.equal(frames?.[0].filename, "https://loja.example.com/_next/static/chunks/app.js");
  assert.equal(frames?.[0].vars, undefined);
  assert.equal(frames?.[1].filename, undefined);
  assert.equal(frames?.[1].context_line, undefined);
  assert.equal(sentryIngestOrigin("https://" + "a".repeat(32) + "@o123.ingest.us.sentry.io/99"), "https://o123.ingest.us.sentry.io");
  assert.equal(sentryIngestOrigin("https://o123.ingest.us.sentry.io.exemplo.com/99"), null);
});

test("staging e preview pedem exclusão dos resultados de busca", () => {
  for (const env of [{ APP_ENV: "staging" }, { VERCEL_ENV: "preview" }]) {
    assert.deepEqual(securityHeaders({ NODE_ENV: "test", ...env }).find(({ key }) => key === "X-Robots-Tag"),
      { key: "X-Robots-Tag", value: "noindex, nofollow" });
  }
  assert.ok(!securityHeaders({ NODE_ENV: "production", APP_ENV: "production" }).some(({ key }) => key === "X-Robots-Tag"));
});

test("o cabeçalho de revisão aceita apenas um SHA completo do build", () => {
  const env = { NODE_ENV: "test", APP_RELEASE_SHA: "a".repeat(40) } as const;
  const revision = (overrides = {}) => securityHeaders({ ...env, ...overrides })
    .find(({ key }) => key === "X-MagazineCaze-Revision")?.value;
  assert.equal(revision(), "a".repeat(40));
  assert.equal(revision({ VERCEL_GIT_COMMIT_SHA: "B".repeat(40) }), "b".repeat(40));
  assert.equal(revision({ APP_RELEASE_SHA: "invalid" }), undefined);
});
