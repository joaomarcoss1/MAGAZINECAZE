import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAccessible(page: Page) {
  await expect(page.getByRole("button", { name: "Só necessários" })
    .or(page.getByRole("button", { name: /Pagar.*com Pix/ }))).toBeEnabled();
  const purchaseButtons = page.getByRole("button", { name: /^(Comprar agora|Adicionar ao carrinho)$/ });
  for (const button of await purchaseButtons.all()) {
    await expect(button).toBeEnabled();
    await expect(button).toHaveCSS("opacity", "1");
  }
  await page.evaluate(() => document.fonts.ready);
  const result = await new AxeBuilder({ page }).withTags([
    "wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa",
  ]).analyze();
  if (result.violations.length) {
    await test.info().attach("Violacoes WCAG", { contentType: "application/json", body: JSON.stringify(result.violations, null, 2) });
  }
  expect(result.violations.map(({ id, nodes }) => ({ rule: id, count: nodes.length,
    examples: nodes.slice(0, 8).map(({ html, failureSummary }) => ({ html, detail: failureSummary })),
  }))).toEqual([]);
}

const product = "/produto/enem-completo-2027";

for (const [name, url] of [
  ["Home", "/"], ["Seleção", "/selecao"], ["Coleção", "/colecao-vendas"], ["Guias e Veritas", "/guias"], ["Categoria", "/categoria/enem-vestibulares"], ["Produto", product],
] as const) {
  test(name + " atende às regras WCAG A e AA verificadas pelo axe", async ({ page }) => {
    const response = await page.goto(url);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("region", { name: "Preferências de cookies" })).toBeVisible();
    await expectAccessible(page);
  });
}

test("Checkout com item atende às regras WCAG A e AA verificadas pelo axe", async ({ page }) => {
  await page.goto(product);
  await page.getByRole("button", { name: "Só necessários" }).click();
  await page.getByRole("button", { name: "Comprar agora" }).first().click();
  await expect(page.getByRole("heading", { name: "Finalizar compra" })).toBeVisible();
  await expect(page.getByLabel("Nome completo")).toBeVisible();
  await expectAccessible(page);
});
