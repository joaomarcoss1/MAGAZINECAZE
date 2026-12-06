import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("pagamento abre caso fiscal e reembolso encaminha revisão", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const number = "FISCAL-" + randomUUID();
  const email = number.toLowerCase() + "@example.com";
  const password = "senha-fiscal-teste-123";
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(created.error).toBeNull();
  const user = created.data.user!.id;
  const bucket = db.storage.from("fiscal-files");
  const uploadedPaths: string[] = [];
  try {
    const order = await db.from("orders").insert({
      number, status: "pending", user_id: user, payment_method: "pix", payment_id: "fiscal-test",
      subtotal_cents: 5000, total_cents: 5000, customer: { email, name: "Cliente de teste" },
    }).select("id").single();
    expect(order.error).toBeNull();
    const id = order.data!.id;
    const queue = () => db.rpc("queue_fiscal_document", { p_order: id, p_kind: "nfe", p_payload: { cnpj_emitente: "12345678000195" }, p_user: user });
    expect((await request.get("/api/cron/processar-fiscal")).status()).toBe(401);
    expect((await db.rpc("mark_order_paid", { p_order: id, p_payment: "fiscal-test" })).error).toBeNull();
    expect((await db.from("fiscal_cases").select("status").eq("order_id", id).single()).data?.status).toBe("paid");
    expect((await queue()).data).toBe(false);
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", user)).error).toBeNull();
    expect((await queue()).data).toBe(true);
    expect((await queue()).data).toBe(false);
    const production = await db.rpc("queue_fiscal_document_in", {
      p_environment: "production", p_order: id, p_kind: "nfe", p_payload: { cnpj_emitente: "12345678000195" }, p_user: user,
    });
    expect(production.error).toBeNull();
    expect(production.data).toBe(true);
    const jobs = await Promise.all([db.rpc("claim_fiscal_documents"), db.rpc("claim_fiscal_documents")]);
    expect(jobs.map((job) => job.error)).toEqual([null, null]);
    expect(jobs.flatMap((job) => job.data).filter((job) => job.order_id === id)).toHaveLength(1);
    expect(jobs.flatMap((job) => job.data).find((job) => job.order_id === id)?.environment).toBe("sandbox");
    const liveQueue = await db.rpc("claim_fiscal_documents_in", { p_environment: "production" });
    expect(liveQueue.error).toBeNull();
    expect(liveQueue.data).toEqual(expect.arrayContaining([expect.objectContaining({ order_id: id, environment: "production" })]));
    expect((await db.rpc("close_checkout_order", { p_order: id, p_status: "refunded", p_payment: "fiscal-test" })).data).toBe(true);
    expect((await db.from("fiscal_cases").select("status").eq("order_id", id).single()).data?.status).toBe("refund_review");
    expect((await queue()).data).toBe(false);

    const doc = liveQueue.data.find((job: { order_id: string }) => job.order_id === id);
    expect((await db.from("fiscal_documents").update({ status: "authorized", provider_number: "7" })
      .eq("id", doc.id)).error).toBeNull();
    const digest = "a".repeat(64);
    const invoice = await db.rpc("reserve_customer_invoice", {
      p_order: id, p_kind: "nfe", p_number: "7", p_digest: digest, p_user: user,
    });
    expect(invoice.error).toBeNull();
    expect(invoice.data).toBeTruthy();
    for (const [extension, contentType, content] of [
      ["pdf", "application/pdf", "%PDF-fixture"], ["xml", "application/xml", "<fixture/>"],
    ]) {
      const path = id + "/" + digest + "." + extension;
      expect((await bucket.upload(path, Buffer.from(content), { contentType })).error).toBeNull();
      uploadedPaths.push(path);
    }
    const publish = await db.rpc("publish_integrated_customer_invoice", {
      p_invoice: invoice.data, p_document: doc.id, p_user: user,
    });
    expect(publish.error).toBeNull();
    expect(publish.data).toBe(true);
    const session = await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } });
    expect(session.status()).toBe(200);
    await page.goto("/conta/notas");
    await expect(page.getByText("NF-e 7", { exact: true })).toBeVisible();
    await expect(page.getByText("Cancelamento confirmado", { exact: true })).toHaveCount(0);
    expect((await db.from("fiscal_documents").update({ status: "cancelled", cancel_status: "cancelled" })
      .eq("id", doc.id)).error).toBeNull();
    await page.reload();
    await expect(page.getByText("Cancelamento confirmado", { exact: true })).toBeVisible();
    expect((await page.request.get("/api/conta/notas/" + invoice.data + "/pdf", { maxRedirects: 0 })).status()).toBe(307);
  } finally {
    if (uploadedPaths.length) await bucket.remove(uploadedPaths);
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(user);
  }
});
