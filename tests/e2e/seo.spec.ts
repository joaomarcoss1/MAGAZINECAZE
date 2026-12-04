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
