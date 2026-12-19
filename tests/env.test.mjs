import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { allowsSimulatedPayments, checkoutAccess, validateEnv } from "../src/lib/env.ts";
import { checkEmailDns } from "../scripts/check-email-dns.mjs";
import { checkRelease } from "../scripts/release-checks.mjs";

const configured = {
  VERCEL_ENV: "production",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "widget-test",
  TURNSTILE_SECRET_KEY: "secret-test",
  UPSTASH_REDIS_REST_URL: "https://redis.example",
  UPSTASH_REDIS_REST_TOKEN: "redis-test",
  NEXT_PUBLIC_SITE_URL: "https://loja.example",
  NEXT_PUBLIC_COMPANY_LEGAL_NAME: "Loja de teste",
  NEXT_PUBLIC_COMPANY_CNPJ: "12.345.678/0001-95",
  NEXT_PUBLIC_COMPANY_ADDRESS: "Rua de Teste, 100",
  NEXT_PUBLIC_SUPPORT_EMAIL: "loja@example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "private-test-key",
  MERCADOPAGO_ACCESS_TOKEN: "private-test-token",
  MERCADOPAGO_WEBHOOK_SECRET: "private-test-secret",
};

test("permite demonstração local sem credenciais", () => validateEnv({}));
test("aceita configuração completa em produção", () => validateEnv(configured));
test("vitrine informativa dispensa dados comerciais, mantém proteção e exige compras pausadas", () => {
  const editorial = {
    ...configured, EDITORIAL_ONLY: "1", CHECKOUT_ACCESS_MODE: "paused",
    NEXT_PUBLIC_COMPANY_LEGAL_NAME: undefined, NEXT_PUBLIC_COMPANY_CNPJ: undefined,
    NEXT_PUBLIC_COMPANY_ADDRESS: undefined, NEXT_PUBLIC_SUPPORT_EMAIL: undefined,
    MERCADOPAGO_ACCESS_TOKEN: undefined, MERCADOPAGO_WEBHOOK_SECRET: undefined,
  };
  assert.doesNotThrow(() => validateEnv(editorial));
  assert.throws(() => validateEnv({ ...editorial, TURNSTILE_SECRET_KEY: undefined }), /TURNSTILE_SECRET_KEY/);
  assert.throws(() => validateEnv({ ...editorial, CHECKOUT_ACCESS_MODE: "open" }), /EDITORIAL_ONLY/);
  assert.throws(() => validateEnv({ ...editorial, MERCADOPAGO_WEBHOOK_SECRET: "active" }), /EDITORIAL_ONLY/);
});
test("aceita o par Redis da Vercel sem misturar credenciais de origens distintas", () => {
  const linked = { ...configured, UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
    KV_REST_API_URL: "https://redis-marketplace.example", KV_REST_API_TOKEN: "redis-marketplace-fixture" };
  assert.doesNotThrow(() => validateEnv(linked));
  assert.throws(() => validateEnv({ ...linked, UPSTASH_REDIS_REST_URL: "https://outra-instancia.example" }), /UPSTASH_REDIS_REST_TOKEN/);
  assert.throws(() => validateEnv({ ...linked, KV_REST_API_URL: "http://redis-marketplace.example" }), /UPSTASH_REDIS_REST_URL/);
});
test("somente o preview sem banco e com compras pausadas pode usar Redis sem Turnstile", () => {
  const preview = { VERCEL_ENV: "preview", CHECKOUT_ACCESS_MODE: "paused", NEXT_PUBLIC_SITE_URL: "https://preview.example",
    KV_REST_API_URL: "https://redis-marketplace.example", KV_REST_API_TOKEN: "redis-fixture" };
  assert.doesNotThrow(() => validateEnv(preview));
  assert.throws(() => validateEnv({ ...preview, KV_REST_API_TOKEN: "" }), /UPSTASH_REDIS_REST_TOKEN/);
  assert.throws(() => validateEnv({ ...preview, TURNSTILE_SECRET_KEY: "fixture" }), /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
  assert.throws(() => validateEnv({ ...preview, CHECKOUT_ACCESS_MODE: "open" }), /TURNSTILE_SECRET_KEY/);
  assert.throws(() => validateEnv({ ...preview, APP_ENV: "staging" }), /TURNSTILE_SECRET_KEY/);
  assert.throws(() => validateEnv({ ...preview, VERCEL_ENV: "production" }), /TURNSTILE_SECRET_KEY/);
});
test("staging e produção exigem origens HTTPS remotas para a loja e para o Supabase", () => {
  for (const env of [configured, { ...configured, VERCEL_ENV: "preview", APP_ENV: "staging" }]) {
    for (const field of ["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
      for (const address of ["https://db.localhost", "https://user:secret@db.example/", "https://db.example/rest/v1",
        "https://db.example/?q=1", "https://db.example/#api", "https://0.0.0.0", "https://[::1]", "https://:"]) {
        assert.throws(() => validateEnv({ ...env, [field]: address }), new RegExp(field));
      }
    }
  }
});
test("rejeita modo da aplicação desconhecido ou incompatível com a implantação", () => {
  for (const env of [{ APP_ENV: "stagin" }, { APP_ENV: "production " },
    { ...configured, APP_ENV: "test" }, { ...configured, APP_ENV: "production", VERCEL_ENV: "preview" }]) {
    assert.throws(() => validateEnv(env), /APP_ENV/);
  }
  assert.doesNotThrow(() => validateEnv({ APP_ENV: "test" }));
});
for (const name of Object.keys(configured).filter((name) => name !== "VERCEL_ENV")) {
  test(`produção recusa ausência de ${name}`, () => {
    assert.throws(() => validateEnv({ ...configured, [name]: " " }), new RegExp(name));
  });
}
test("rejeita configuração parcial do banco", () => {
  assert.throws(() => validateEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321" }),
    /SUPABASE_SERVICE_ROLE_KEY/);
});
test("permite simulação com Supabase na própria máquina", () => validateEnv({
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-public",
  SUPABASE_SERVICE_ROLE_KEY: "local-private",
}));
test("rejeita banco remoto com gateway ausente", () => {
  assert.throws(() => validateEnv({
    NEXT_PUBLIC_SUPABASE_URL: configured.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: configured.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: configured.SUPABASE_SERVICE_ROLE_KEY,
  }), /MERCADOPAGO_ACCESS_TOKEN/);
});
test("produção fora da Vercel também exige HTTPS", () => {
  assert.throws(() => validateEnv({
    ...configured, VERCEL_ENV: undefined, APP_ENV: "production",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  }), /NEXT_PUBLIC_SITE_URL/);
});

test("verificação de lançamento informa nomes de variáveis sem imprimir valores", () => {
  const env = { ...configured, CRON_SECRET: "cron-fixture", RESEND_API_KEY: "email-fixture", ORDER_EMAIL_FROM: "Loja <loja@example.com>" };
  const run = (overrides = {}) => spawnSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/check-production.mjs",
  ], { env: { ...env, ...overrides }, encoding: "utf8" });

  const valid = run();
  assert.equal(valid.status, 0, valid.stderr);
  const missing = run({ CRON_SECRET: "", NEXT_PUBLIC_SITE_URL: "https://loja.example/caminho", MERCADOPAGO_WEBHOOK_SECRET: "" });
  assert.equal(missing.status, 1);
  for (const name of ["CRON_SECRET", "NEXT_PUBLIC_SITE_URL", "MERCADOPAGO_WEBHOOK_SECRET"]) assert.match(missing.stderr, new RegExp(name));
  for (const secret of ["email-fixture", env.MERCADOPAGO_ACCESS_TOKEN, env.SUPABASE_SERVICE_ROLE_KEY]) {
    assert.equal(missing.stderr.includes(secret), false);
  }
});

test("sondagem de release usa apenas GET e sinaliza perda de proteção ou domínio incorreto", async () => {
  const site = "https://loja.example";
  const html = { "Content-Type": "text/html", "Content-Security-Policy": "frame-ancestors 'none'" };
  const headers = { "Content-Type": "application/xml" };
  const sitemap = (origin) => "<sitemapindex><sitemap><loc>" + origin + "/bloco.xml</loc></sitemap></sitemapindex>";
  const pages = (broken) => ({
    "/": () => new Response(broken ? "Modo demonstração" : "Magazine Cazé", { headers: html }),
    "/checkout": () => new Response("Finalizar compra", { headers: html }),
    "/conta": () => new Response(null, { status: 307, headers: { Location: broken ? "https://errado.example/entrar" : "/entrar?next=/conta" } }),
    "/robots.txt": () => new Response("Sitemap: " + site + "/sitemap.xml\r\n"),
    "/sitemap.xml": () => new Response(sitemap(broken ? "https://errado.example" : site), { headers }),
    "/api/cron/sondar-operacao": () => new Response(null, { status: broken ? 200 : 401 }),
    "/produto/curso-teste": () => new Response("Produto público", { headers: html }),
  });
  const fixture = (broken) => async (url, options) => {
    assert.equal(url.origin, site);
    assert.equal(options.method, "GET");
    assert.equal(options.redirect, "manual");
    assert.equal(options.headers, undefined);
    return pages(broken)[url.pathname]();
  };

  const clean = await checkRelease(site, "curso-teste", { request: fixture(false) });
  assert.equal(clean.length, 7);
  assert.ok(clean.every(({ ok }) => ok));
  const editorial = async (url, options) => {
    if (url.pathname === "/selecao") return new Response(
      '<h1>Seleção Magazine Cazé</h1><form role="search" aria-label="Filtrar seleção"></form>', { headers: html },
    );
    if (url.pathname === "/") return new Response('<main id="selecao">Magazine Cazé</main>', { headers: html });
    if (url.pathname === "/checkout") return new Response("Finalizar compra. Compras temporariamente pausadas", { headers: html });
    return fixture(false)(url, options);
  };
  const catalog = await checkRelease(site, undefined, { request: editorial, catalogOnly: true });
  assert.equal(catalog.length, 7);
  assert.ok(catalog.every(({ ok }) => ok));
  const withoutSearch = await checkRelease(site, undefined, { catalogOnly: true, request: (url, options) =>
    url.pathname === "/selecao" ? new Response("<h1>Seleção Magazine Cazé</h1>", { headers: html }) : editorial(url, options),
  });
  assert.equal(withoutSearch.find(({ label }) => label === "Seleção externa com busca").detail, "Busca da seleção externa ausente.");
  const wrongMode = await checkRelease(site, undefined, { request: fixture(false), catalogOnly: true });
  assert.match(wrongMode[0].detail, /seleção externa/);
  assert.match(wrongMode[1].detail, /deve informar a pausa/);
  const sales = await checkRelease(site, undefined, { request: editorial });
  assert.equal(sales[1].detail, "O checkout está pausado.");
  const rejected = (await checkRelease(site, undefined, { request: fixture(true) })).filter(({ ok }) => !ok);
  assert.equal(rejected.length, 4);
  assert.match(rejected[0].detail, /modo demonstração/);
  assert.match(rejected[1].detail, /outra origem/);
  assert.match(rejected[2].detail, /sitemaps em outra origem/);
  assert.match(rejected[3].detail, /HTTP 401/);
  const flat = await checkRelease(site, undefined, { request: async (url, options) => url.pathname === "/sitemap.xml"
    ? new Response("<urlset/>", { headers }) : fixture(false)(url, options) });
  assert.equal(flat.find(({ label }) => label.startsWith("Índice")).detail, "O XML deve ser um índice de sitemaps.");
  const preview = await checkRelease(site, undefined, { request: async (url, options) => url.pathname === "/"
    ? new Response("Revisão", { headers: { ...html, "X-Robots-Tag": "noindex, nofollow" } })
    : fixture(false)(url, options) });
  assert.match(preview[0].detail, /noindex/);
  const revision = "a".repeat(40);
  const staging = async (url, options) => {
    if (url.pathname === "/") return new Response("Revisão", {
      headers: { ...html, "X-Robots-Tag": "noindex", "X-MagazineCaze-Revision": revision },
    });
    if (url.pathname === "/robots.txt") return new Response("User-Agent: *");
    return fixture(false)(url, options);
  };
  assert.ok((await checkRelease(site, undefined, { staging: true, revision, request: staging })).every(({ ok }) => ok));
  const stale = await checkRelease(site, undefined, { staging: true, revision: "b".repeat(40), request: staging });
  assert.match(stale[0].detail, /difere do SHA/);
  await assert.rejects(checkRelease(site, undefined, { revision: "abc", request: staging }), /SHA completo/);
  const offline = await checkRelease(site, undefined, { request: async () => { throw new Error("fixture"); } });
  assert.ok(offline.every(({ status, detail }) => status === null && detail.includes("consulta HTTP")));
  await assert.rejects(checkRelease("http://loja.example", undefined, { request: fixture(false) }), /origem HTTPS/);
});

test("checkout piloto usa o e-mail confirmado da sessao e o mesmo e-mail no pedido", () => {
  const invite = "convidado@example.com";
  const user = { email: invite, emailVerified: true };
  const pilot = { CHECKOUT_ACCESS_MODE: "pilot", CHECKOUT_PILOT_EMAILS: " Convidado@Example.com , lista@example.com " };
  assert.equal(checkoutAccess({}, null, invite), "allowed");
  assert.equal(checkoutAccess(pilot, user, invite.toUpperCase()), "allowed");
  assert.equal(checkoutAccess(pilot, null, invite), "invitation_required");
  assert.equal(checkoutAccess(pilot, { ...user, emailVerified: false }, invite), "invitation_required");
  assert.equal(checkoutAccess(pilot, user, "lista@example.com"), "invitation_required");
  assert.equal(checkoutAccess(pilot, { ...user, email: "fora@example.com" }, "fora@example.com"), "invitation_required");
  assert.equal(checkoutAccess({ CHECKOUT_ACCESS_MODE: "paused" }, user, invite), "paused");
  assert.equal(checkoutAccess({ CHECKOUT_ACCESS_MODE: "invalido" }, user, invite), "paused");
  assert.doesNotThrow(() => validateEnv({ ...configured, ...pilot }));
  assert.throws(() => validateEnv({ ...configured, CHECKOUT_ACCESS_MODE: "pilot" }), /CHECKOUT_PILOT_EMAILS/);
  assert.throws(() => validateEnv({ ...configured, ...pilot, CHECKOUT_PILOT_EMAILS: "invalido" }), /CHECKOUT_PILOT_EMAILS/);
  assert.throws(() => validateEnv(pilot), /NEXT_PUBLIC_SUPABASE_URL/);
});

test("consulta DNS de e-mail recompõe TXT e usa os endereços informados pelo operador", async () => {
  const entries = {
    "outbound.envio.loja.example": [["outro TXT"], ["v=spf1 include:provedor.example ", "-all"]],
    "resend._domainkey.envio.loja.example": [["v=DKIM1; k=rsa; ", "p=QUJDRA=="]],
    "_dmarc.loja.example": [["v=DMARC1; p=quarantine"]],
  };
  const resolver = { resolveTxt: async (name) => {
    assert.ok(Object.hasOwn(entries, name));
    return entries[name];
  } };
  const run = () => checkEmailDns("ENVIO.loja.example.", "outbound.envio.loja.example", "resend", "loja.example", resolver);
  const valid = await run();
  assert.deepEqual(valid.map(({ label, name, ok }) => [label, name, ok]), Object.keys(entries)
    .map((name, index) => [["SPF", "DKIM", "DMARC"][index], name, true]));
  assert.ok(valid.every(({ detail }) => !detail.includes("QUJDRA")));

  entries["outbound.envio.loja.example"].push(["v=spf1 -all"]);
  entries["resend._domainkey.envio.loja.example"] = [["v=DKIM1; p="]];
  entries["_dmarc.loja.example"] = [["v=DMARC1; p=inválida"]];
  assert.deepEqual((await run()).map(({ ok }) => ok), [false, false, false]);

  const fromDomain = await checkEmailDns("envio.loja.example", "outbound.envio.loja.example", "resend", undefined, {
    resolveTxt: async (name) => {
      if (name.startsWith("_dmarc.")) assert.equal(name, "_dmarc.envio.loja.example");
      throw Object.assign(new Error("fixture"), { code: name.startsWith("_dmarc.") ? "ENOTFOUND" : "ETIMEOUT" });
    },
  });
  assert.match(fromDomain[0].detail, /indisponível/);
  assert.match(fromDomain[2].detail, /ausente/);
  await assert.rejects(checkEmailDns("https://loja.example", "outbound.loja.example", "resend", undefined, resolver), /domínios DNS/);
  await assert.rejects(checkEmailDns("loja.example", "outbound.loja.example", "a._domainkey", undefined, resolver), /seletor DKIM/);
  await assert.rejects(checkEmailDns("loja.example", "outbound.loja.example", "resend", "errado.example", resolver), /domínio pai/);
});

test("staging exige banco, gateway e proteção e rejeita configuração produtiva", () => {
  const staging = { ...configured, VERCEL_ENV: "preview", APP_ENV: "staging" };
  assert.doesNotThrow(() => validateEnv(staging));
  for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "MERCADOPAGO_ACCESS_TOKEN",
    "MERCADOPAGO_WEBHOOK_SECRET", "TURNSTILE_SECRET_KEY"]) {
    assert.throws(() => validateEnv({ ...staging, [key]: "" }), new RegExp(key));
  }
  assert.throws(() => validateEnv({ ...staging, NEXT_PUBLIC_SUPABASE_URL: "https://localhost" }), /NEXT_PUBLIC_SUPABASE_URL/);
  assert.throws(() => validateEnv({ ...staging, VERCEL_ENV: "production" }), /APP_ENV/);
  assert.throws(() => validateEnv({ ...staging, FOCUS_NFE_MODE: "production" }), /FOCUS_NFE_MODE/);
  const freight = { ...staging, NEXT_PUBLIC_FREIGHT_MODE: "melhor-envio", MELHOR_ENVIO_SANDBOX: "0",
    MELHOR_ENVIO_TOKEN: "fixture", MELHOR_ENVIO_USER_AGENT: "fixture", MELHOR_ENVIO_ORIGIN_CEP: "01001000" };
  assert.throws(() => validateEnv(freight), /MELHOR_ENVIO_SANDBOX/);
  assert.doesNotThrow(() => validateEnv({ ...freight, MELHOR_ENVIO_SANDBOX: "1" }));
});

test("check de staging valida sem expor os valores do ambiente", () => {
  const env = { ...configured, VERCEL_ENV: "preview", CRON_SECRET: "cron-fixture", RESEND_API_KEY: "email-fixture",
    ORDER_EMAIL_FROM: "Loja <loja@example.com>" };
  const run = (overrides = {}) => spawnSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/check-production.mjs", "staging",
  ], { env: { ...env, ...overrides }, encoding: "utf8" });
  assert.match(run().stdout, /staging preenchida/);
  assert.match(run({ VERCEL_ENV: "", APP_ENV: "production" }).stderr, /APP_ENV/);
  const missing = run({ NEXT_PUBLIC_SUPABASE_URL: "https://localhost", RESEND_API_KEY: "" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(missing.stderr, /RESEND_API_KEY/);
  assert.equal(missing.stderr.includes(env.SUPABASE_SERVICE_ROLE_KEY), false);
});

test("staging com compras pausadas aceita gateway ausente e bloqueia pagamentos simulados", () => {
  const paused = { ...configured, VERCEL_ENV: "preview", APP_ENV: "staging", CHECKOUT_ACCESS_MODE: "paused",
    MERCADOPAGO_ACCESS_TOKEN: "", MERCADOPAGO_WEBHOOK_SECRET: "" };
  assert.doesNotThrow(() => validateEnv(paused));
  assert.equal(allowsSimulatedPayments(paused), false);
  assert.equal(allowsSimulatedPayments({}), true);
  assert.throws(() => validateEnv({ ...paused, CHECKOUT_ACCESS_MODE: "open" }), /MERCADOPAGO_ACCESS_TOKEN/);
  assert.throws(() => validateEnv({ ...paused, MERCADOPAGO_ACCESS_TOKEN: "fixture" }), /MERCADOPAGO_WEBHOOK_SECRET/);
  assert.throws(() => validateEnv({ ...paused, TURNSTILE_SECRET_KEY: "" }), /TURNSTILE_SECRET_KEY/);
  const production = { ...paused, VERCEL_ENV: "production", APP_ENV: "production" };
  assert.doesNotThrow(() => validateEnv(production));
  assert.equal(allowsSimulatedPayments(production), false);
  assert.equal(allowsSimulatedPayments({ CHECKOUT_ACCESS_MODE: "paused" }), false);
  assert.throws(() => validateEnv({ ...production, CHECKOUT_ACCESS_MODE: "open" }), /MERCADOPAGO_ACCESS_TOKEN/);
  assert.throws(() => validateEnv({ ...production, NEXT_PUBLIC_COMPANY_CNPJ: "" }), /NEXT_PUBLIC_COMPANY_CNPJ/);
});

test("a checagem de staging exige apenas os templates do WhatsApp habilitados", () => {
  const env = { ...configured, VERCEL_ENV: "preview", CRON_SECRET: "cron-fixture", RESEND_API_KEY: "email-fixture",
    ORDER_EMAIL_FROM: "Loja <loja@example.com>", WHATSAPP_GRAPH_VERSION: "v21.0", WHATSAPP_PHONE_NUMBER_ID: "54321",
    WHATSAPP_ACCESS_TOKEN: "whatsapp-fixture", WHATSAPP_PIX_TEMPLATE: "aviso_pix", WHATSAPP_SHIPMENT_TEMPLATE: "aviso_envio" };
  const run = (overrides) => spawnSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/check-production.mjs", "staging",
  ], { env: { ...env, ...overrides }, encoding: "utf8" });
  const order = { NEXT_PUBLIC_ORDER_WHATSAPP_ENABLED: "1" };
  assert.equal(run(order).status, 0);
  const cart = { CART_RECOVERY_WHATSAPP_ENABLED: "1" };
  assert.equal(run({ ...cart, WHATSAPP_CART_TEMPLATE: "lembrete_carrinho", WHATSAPP_PIX_TEMPLATE: "" }).status, 0);
  const incomplete = run({ ...order, ...cart, WHATSAPP_GRAPH_VERSION: "21", WHATSAPP_SHIPMENT_TEMPLATE: "inválido" });
  assert.equal(incomplete.status, 1);
  for (const name of ["WHATSAPP_GRAPH_VERSION", "WHATSAPP_SHIPMENT_TEMPLATE", "WHATSAPP_CART_TEMPLATE"]) {
    assert.equal(incomplete.stderr.split(name).length, 2);
  }
  assert.equal(incomplete.stderr.includes(env.WHATSAPP_ACCESS_TOKEN), false);
});

test("a checagem de lançamento valida analytics habilitado sem expor credenciais", () => {
  const env = { ...configured, CRON_SECRET: "cron-fixture", RESEND_API_KEY: "email-fixture",
    ORDER_EMAIL_FROM: "Loja <loja@example.com>", GA4_FUNNEL_ENABLED: "1", GA4_MEASUREMENT_ID: "G-TEST1234",
    GA4_API_SECRET: "ga4-fixture", GA4_CLIENT_ID_SECRET: "fixture-ga4".repeat(4),
    META_CONVERSIONS_ENABLED: "1", META_PIXEL_ID: "12345678", META_CONVERSIONS_TOKEN: "meta-fixture",
    META_EXTERNAL_ID_SECRET: "fixture-meta".repeat(4) };
  const run = (overrides) => spawnSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/check-production.mjs",
  ], { env: { ...env, ...overrides }, encoding: "utf8" });
  assert.equal(run({}).status, 0);
  assert.equal(run({ GA4_FUNNEL_ENABLED: "0", GA4_API_SECRET: "", META_CONVERSIONS_ENABLED: "0", META_PIXEL_ID: "" }).status, 0);
  const incomplete = run({ GA4_FUNNEL_ENABLED: "0", GA4_PURCHASE_ENABLED: "1", GA4_CLIENT_ID_SECRET: "curto", META_PIXEL_ID: "inválido" });
  assert.equal(incomplete.status, 1);
  assert.match(incomplete.stderr, /GA4_CLIENT_ID_SECRET/);
  assert.match(incomplete.stderr, /META_PIXEL_ID/);
  for (const secret of [env.GA4_API_SECRET, env.META_CONVERSIONS_TOKEN, "curto"]) {
    assert.equal(incomplete.stderr.includes(secret), false);
  }
});

test("optar pela Focus NFe valida as credenciais e o emitente do ambiente", () => {
  assert.doesNotThrow(() => validateEnv({ FOCUS_NFE_MODE: "sandbox" }));
  assert.throws(() => validateEnv({ FOCUS_NFE_HOMOLOG_TOKEN: "fixture" }), /FOCUS_NFE_HOMOLOG_CNPJ/);
  assert.throws(() => validateEnv({ FOCUS_NFE_HOMOLOG_CNPJ: "12.345.678/0001-95" }), /FOCUS_NFE_HOMOLOG_TOKEN/);
  assert.throws(() => validateEnv({ FOCUS_NFE_MODE: "inválido" }), /FOCUS_NFE_MODE/);
  const live = { ...configured, FOCUS_NFE_MODE: "production", FOCUS_NFE_PRODUCTION_TOKEN: "fixture",
    FOCUS_NFE_PRODUCTION_CNPJ: "12345678000195" };
  assert.doesNotThrow(() => validateEnv(live));
  assert.throws(() => validateEnv({ ...live, FOCUS_NFE_PRODUCTION_TOKEN: "" }), /FOCUS_NFE_PRODUCTION_TOKEN/);
  assert.throws(() => validateEnv({ ...live, FOCUS_NFE_PRODUCTION_CNPJ: "12345678000295" }), /FOCUS_NFE_PRODUCTION_CNPJ/);
  assert.throws(() => validateEnv({ ...live, VERCEL_ENV: "preview", APP_ENV: "production" }), /FOCUS_NFE_MODE/);
});
