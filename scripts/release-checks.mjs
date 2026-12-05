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
  return root === "sitemapindex" ? locations : [];
}

export async function checkRelease(input, productSlug, request = fetch) {
  const site = new URL(input);
  if (site.protocol !== "https:" || site.username || site.password || site.pathname !== "/" || site.search || site.hash) {
    throw new Error("Informe a origem HTTPS da loja.");
  }
  if (productSlug && !/^[a-z0-9_-]{1,100}$/.test(productSlug)) throw new Error("Informe o slug público do produto.");

  const siteUrl = site.origin;
  const page = (response) => response.ok && response.headers.get("content-type")?.includes("text/html");
  const checks = [
    ["Home pública sem demonstração", "/", async (response) =>
      page(response) && !(await response.text()).includes("Modo demonstração") &&
      response.headers.get("content-security-policy")?.includes("frame-ancestors 'none'")],
    ["Checkout público", "/checkout", async (response) =>
      page(response) && (await response.text()).includes("Finalizar compra")],
    ["Conta exige autenticação", "/conta", (response) => {
      const location = response.headers.get("location");
      const destination = location && new URL(location, siteUrl);
      return [307, 308].includes(response.status) && destination?.origin === siteUrl && destination.pathname === "/entrar";
    }],
    ["Robots aponta para o domínio informado", "/robots.txt", async (response) =>
      response.ok && (await response.text()).split(/\r?\n/).includes("Sitemap: " + siteUrl + "/sitemap.xml")],
    ["Índice de sitemaps usa o domínio informado", "/sitemap.xml", async (response) => {
      if (!response.ok || !response.headers.get("content-type")?.includes("xml")) return false;
      const locations = sitemapLocations(await response.text());
      return locations.length > 0 && locations.every((value) => new URL(value).origin === siteUrl);
    }],
    ["Sondagem operacional exige credencial", "/api/cron/sondar-operacao", (response) => response.status === 401],
  ];
  if (productSlug) checks.push(["Produto público", "/produto/" + productSlug, page]);

  return Promise.all(checks.map(async ([label, path, verify]) => {
    try {
      const response = await request(new URL(path, siteUrl), {
        method: "GET", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(7000),
      });
      return { label, ok: Boolean(await verify(response)), status: response.status };
    } catch {
      return { label, ok: false, status: null };
    }
  }));
}
