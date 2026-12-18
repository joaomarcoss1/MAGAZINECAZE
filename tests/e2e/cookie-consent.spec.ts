import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { consentMaxAgeSeconds, cookieConsentKey, readConsent, storeConsent } from "../../src/lib/cookie-consent";

test("visitante escolhe categorias e pode revogar pelo rodapé", async ({ page, context }) => {
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Preferências de cookies" });
  await banner.getByRole("button", { name: "Configurar" }).click();
  await expect(banner.getByLabel("Métricas de uso")).not.toBeChecked();
  await expect(banner.getByLabel("Marketing")).not.toBeChecked();
  await banner.getByLabel("Métricas de uso").check();
  await banner.getByRole("button", { name: "Salvar preferências" }).click();
  await expect(banner).toBeHidden();

  await page.reload();
  await expect(banner).toBeHidden();
  await page.getByRole("button", { name: "Gerenciar cookies" }).click();
  await expect(banner.getByLabel("Métricas de uso")).toBeChecked();
  await banner.getByRole("button", { name: "Só necessários" }).click();
  await expect(banner).toBeHidden();
  const local = await page.evaluate((key) => localStorage.getItem(key), cookieConsentKey);
  expect(readConsent(local)).toEqual({ analytics: false, marketing: false });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (url) {
    const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const visitor = (await context.cookies()).find((item) => item.name === "caze-cookie-visitor");
    expect(visitor?.httpOnly).toBe(true);
    const audit = await db.from("cookie_consents").select("analytics,marketing").eq("visitor_id", visitor!.value).order("id");
    expect(audit.data).toEqual([{ analytics: true, marketing: false }, { analytics: false, marketing: false }]);
  }
});

test("consentimento local vencido exige uma nova escolha", () => {
  expect(readConsent(storeConsent({ analytics: true, marketing: true }, 0), consentMaxAgeSeconds * 1000)).toBeNull();
});
