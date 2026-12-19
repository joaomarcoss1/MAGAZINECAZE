import { SaxesParser } from "saxes";

function sitemapLocations(xml) {
  const parser = new SaxesParser({ xmlns: true });
  const locations = [];
  let location = null;
  let root = null;
  parser.on("opentag", (tag) => {
    root ??= tag.local;
    if (tag.local === "loc") location = "";
  });
  parser.on("text", (value) => { if (location !== null) location += value; });
  parser.on("closetag", ({ local }) => {
    if (local === "loc" && location !== null) {
      locations.push(location.trim());
      location = null;
    }
  });
  parser.write(xml).close();
  return root === "sitemapindex" ? locations : null;
}

export async function checkRelease(input, productSlug, { request = fetch, revision, staging = false, catalogOnly = false } = {}) {
  const site = new URL(input);
  if (site.protocol !== "https:" || site.username || site.password || site.pathname !== "/" || site.search || site.hash) {
    throw new Error("Informe a origem HTTPS da loja.");
  }
  if (productSlug && !/^[a-z0-9_-]{1,100}$/.test(productSlug)) throw new Error("Informe o slug público do produto.");

  if (revision !== undefined && !/^[a-f0-9]{40}$/i.test(revision)) throw new Error("Informe o SHA completo da revisão Git.");

  const siteUrl = site.origin;
  const page = (response) => {
    if (!response.ok) return "Página indisponível.";
    return response.headers.get("content-type")?.includes("text/html") ? true : "A resposta não é HTML.";
  };

  const checks = [
    ["Home pública sem demonstração", "/", async (response) => {
      const html = page(response);
      if (html !== true) return html;
      const issues = [];
      const body = await response.text();
      if (body.includes("Modo demonstração")) issues.push("Exibe o modo demonstração.");
      if (catalogOnly && !body.includes('id="selecao"')) issues.push("A seleção externa está ausente da home.");
      const noindex = /\bnoindex\b/i.test(response.headers.get("x-robots-tag") ?? "");
      if (staging && !noindex) issues.push("O staging deve sinalizar noindex.");
      if (!staging && noindex) issues.push("A home contém X-Robots-Tag noindex.");
      if (revision && response.headers.get("x-magazinecaze-revision")?.toLowerCase() !== revision.toLowerCase()) {
        issues.push("O cabeçalho da revisão está ausente ou difere do SHA esperado.");
      }
      if (!response.headers.get("content-security-policy")?.includes("frame-ancestors 'none'")) {
        issues.push("CSP sem a regra esperada de frame-ancestors.");
      }
      return issues.length ? issues.join(" ") : true;
    }],
    [catalogOnly ? "Checkout informa a pausa" : "Checkout público", "/checkout", async (response) => {
      const html = page(response);
      if (html !== true) return html;
      const body = await response.text();
      if (!body.includes("Finalizar compra")) return "Texto esperado do checkout ausente.";
      const paused = body.includes("Compras temporariamente pausadas");
      if (paused === catalogOnly) return true;
      return catalogOnly ? "A página do checkout deve informar a pausa." : "O checkout está pausado.";
    }],
    ["Conta exige autenticação", "/conta", (response) => {
      const location = response.headers.get("location");
      if (![307, 308].includes(response.status) || !location) return "A conta deve redirecionar visitantes para entrar.";
      const destination = new URL(location, siteUrl);
      return destination.origin === siteUrl && destination.pathname === "/entrar"
        ? true : "Redirecionamento para outra origem ou rota.";
    }],
    [staging ? "Robots de staging omite sitemap" : "Robots aponta para o domínio informado", "/robots.txt", async (response) => {
      if (!response.ok) return "robots.txt indisponível.";
      const contents = await response.text();
      if (staging) return /^Sitemap:/im.test(contents) ? "O staging anuncia um sitemap." : true;
      return contents.split(/\r?\n/).includes("Sitemap: " + siteUrl + "/sitemap.xml")
        ? true : "Referência ao sitemap esperado ausente.";
    }],
    ["Índice de sitemaps usa o domínio informado", "/sitemap.xml", async (response) => {
      if (!response.ok || !response.headers.get("content-type")?.includes("xml")) return "Resposta XML indisponível.";
      const locations = sitemapLocations(await response.text());
      if (!locations) return "O XML deve ser um índice de sitemaps.";
      if (!locations.length) return "Índice sem sitemaps.";
      return locations.every((value) => new URL(value).origin === siteUrl) ? true : "Há sitemaps em outra origem.";
    }],
    ["Sondagem operacional exige credencial", "/api/cron/sondar-operacao", (response) =>
      response.status === 401 ? true : "A rota deve responder HTTP 401 sem credenciais."],
  ];
  if (catalogOnly) checks.push(["Seleção externa com busca", "/selecao", async (response) => {
    const html = page(response);
    if (html !== true) return html;
    const body = await response.text();
    if (!/<h1[^>]*>Seleção Magazine Cazé<\/h1>/u.test(body)) return "Título da seleção externa ausente.";
    return /<form[^>]*aria-label="Filtrar seleção"[^>]*>/u.test(body) ? true : "Busca da seleção externa ausente.";
  }]);
  if (productSlug) checks.push(["Produto público", "/produto/" + productSlug, page]);

  return Promise.all(checks.map(async ([label, path, verify]) => {
    let response;
    try {
      response = await request(new URL(path, siteUrl), {
        method: "GET", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(7000),
      });
    } catch {
      return { label, ok: false, status: null, detail: "A consulta HTTP não respondeu." };
    }
    let verdict;
    try {
      verdict = await verify(response);
    } catch {
      verdict = "Resposta com formato inesperado.";
    }
    return { label, ok: verdict === true, status: response.status, detail: verdict === true ? null : verdict };
  }));
}
