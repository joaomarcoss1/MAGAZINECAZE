import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { rehearsePrivateFileRestore } from "./restore-private-file";

test("download usa um PDF privado restaurado e reutilizado por pedido", async ({ page, request }, testInfo) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const cache = db.storage.from("digital-watermarked");
  const key = randomUUID();
  const slug = "pdf-" + key;
  const address = slug + ".pdf";
  const email = slug + "@example.com";
  const password = "senha-pdf-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  let orderId: string | undefined;
  try {
    const fixture = await PDFDocument.create();
    fixture.addPage();
    fixture.addPage([320, 420]);
    const bytes = await fixture.save();
    expect((await db.storage.from("digital").upload(address, bytes, { contentType: "application/pdf" })).error).toBeNull();
    await rehearsePrivateFileRestore(db, "digital", address, "application/pdf", testInfo);
    const item = await db.from("products").insert({ slug, title: "PDF de teste", type: "ebook", category_slug: "ebooks",
      price_cents: 2500, delivery_path: address }).select("id").single();
    expect(item.error).toBeNull();
    const productId = item.data!.id;
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    const created = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: { items: [{ id: productId, quantity: 1 }], method: "pix",
        customer: { name: "Maria José de Teste", email, cpf: "52998224725", phone: "85912345678" } },
    });
    expect(created.ok()).toBe(true);
    orderId = (await created.json()).orderId;
    expect((await page.request.post(`/api/pedidos/${orderId}/simular`)).ok()).toBe(true);
    const path = `/api/download/${productId}?pedido=${orderId}`;
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(403);
    const reply = await page.request.get(path, { maxRedirects: 0 });
    expect(reply.status()).toBe(307);
    const signed = reply.headers().location;
    expect(new URL(signed).pathname).toContain("/digital-watermarked/" + orderId + "/");
    const stamped = await request.get(signed);
    expect(stamped.ok()).toBe(true);
    const pdf = await PDFDocument.load(await stamped.body());
    expect(pdf.getPageCount()).toBe(2);
    expect(await stamped.body()).not.toEqual(Buffer.from(bytes));
    const next = await page.request.get(path, { maxRedirects: 0 });
    expect(new URL(next.headers().location).pathname).toBe(new URL(signed).pathname);
    expect((await cache.list(orderId!)).data).toHaveLength(1);
  } finally {
    if (orderId) {
      const files = await cache.list(orderId);
      if (files.data?.length) await cache.remove(files.data.map((file) => orderId + "/" + file.name));
    }
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().eq("slug", slug);
    await db.storage.from("digital").remove([address]);
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});
