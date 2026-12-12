import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("captura e usa UTM no checkout somente com marketing autorizado", async ({ page, context, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const keys = [randomUUID(), randomUUID()];
  const source = "busca-" + keys[0].slice(0, 8);
  try {
    const denied = await page.request.post("/api/origem/atribuir", {
      headers: { Origin: baseURL! }, data: { source },
    });
    expect(denied.status()).toBe(403);
    await page.goto("/produto/enem-completo-2027?utm_source=" + source + "&utm_medium=cpc&utm_campaign=volta-as-aulas");
    const banner = page.getByRole("region", { name: "Preferências de cookies" });
    const recorded = page.waitForResponse((response) => response.url().endsWith("/api/origem/atribuir"));
    await banner.getByRole("button", { name: "Aceitar opcionais" }).click();
    expect((await recorded).status()).toBe(204);
    expect((await context.cookies()).find((cookie) => cookie.name === "caze-campanha")?.httpOnly).toBe(true);
    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    const buy = async (key: string) => {
      const response = await page.request.post("/api/checkout", {
        headers: { "Idempotency-Key": key },
        data: { items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
          customer: { name: "Cliente de campanha", email: key + "@example.com", cpf: "11144477735", phone: "85912345678" } },
      });
      expect(response.ok()).toBe(true);
      const { orderId } = await response.json();
      const result = await db.from("order_campaigns").select("source,medium,campaign").eq("order_id", orderId).maybeSingle();
      expect(result.error).toBeNull();
      return result.data;
    };
    expect(await buy(keys[0])).toEqual({ source, medium: "cpc", campaign: "volta-as-aulas" });

    await page.getByRole("button", { name: "Gerenciar cookies" }).click();
    const revoked = page.waitForResponse((response) => response.url().endsWith("/api/preferencias/cookies"));
    await banner.getByRole("button", { name: "Só necessários" }).click();
    expect((await revoked).ok()).toBe(true);
    expect((await context.cookies()).some((cookie) => cookie.name === "caze-campanha")).toBe(false);
    expect(await buy(keys[1])).toBeNull();
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
  }
});
