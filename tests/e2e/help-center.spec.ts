import { expect, test } from "@playwright/test";

test("cliente encontra ajuda pesquisando sem acentos", async ({ page }) => {
  await page.goto("/ajuda");
  await page.getByRole("searchbox", { name: "Buscar nas perguntas" }).fill("devolucao");
  await page.getByRole("main").getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("Onde encontro a nota fiscal?")).toHaveCount(0);
  await page.getByText("Como solicito cancelamento, troca ou devolução?").click();
  await expect(page.getByRole("link", { name: "Ver trocas e reembolso" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar nas perguntas" }).fill("assunto inexistente");
  await page.getByRole("main").getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("Nenhuma pergunta encontrada.")).toBeVisible();
});
