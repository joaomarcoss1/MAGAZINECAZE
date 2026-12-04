import { expect, test } from "@playwright/test";

test("produto e listagens expõem URL canônica e dados estruturados", async ({ page }) => {
  await page.goto("/produto/enem-completo-2027");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/produto\/enem-completo-2027$/);
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? "{}");
  expect(data["@graph"]).toEqual(expect.arrayContaining([
    expect.objectContaining({ "@type": "Product", offers: expect.objectContaining({ priceCurrency: "BRL" }) }),
    expect.objectContaining({ "@type": "BreadcrumbList" }),
  ]));

  await page.goto("/produtos?tipo=ebook&pagina=2");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/produtos$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto("/produtos?pagina=2");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/produtos\?pagina=2$/);
});

test("produto e categoria geram imagens sociais em PNG", async ({ page, request }) => {
  for (const path of ["/produto/enem-completo-2027", "/categoria/ebooks"]) {
    await page.goto(path);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toBeTruthy();
    const response = await request.get(new URL(image!).pathname + new URL(image!).search);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/png");
    const body = await response.body();
    expect(body.readUInt32BE(16)).toBe(1200);
    expect(body.readUInt32BE(20)).toBe(630);
  }
});

test("texto editorial de categoria leva aos guias e o sitemap os inclui", async ({ page, request }) => {
  await page.goto("/categoria/enem-vestibulares");
  await page.getByRole("link", { name: "Como montar um plano de estudo para o ENEM" }).click();
  await expect(page.getByRole("heading", { name: "Como montar um plano de estudo para o ENEM" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Provas e gabaritos do Inep" })).toBeVisible();
  const sitemap = await request.get("/catalogo-sitemap/sitemap/paginas.xml");
  expect(await sitemap.text()).toContain("/guias/como-comecar-nos-concursos-do-nordeste");
});
