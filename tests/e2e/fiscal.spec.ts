import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("pagamento abre caso fiscal e reembolso encaminha revisão", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const number = "FISCAL-" + randomUUID();
  const email = number.toLowerCase() + "@example.com";
  const created = await db.auth.admin.createUser({ email, password: "senha-fiscal-teste-123", email_confirm: true });
  expect(created.error).toBeNull();
  const user = created.data.user!.id;
  try {
    const order = await db.from("orders").insert({
      number, status: "pending", payment_method: "pix", payment_id: "fiscal-test",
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
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(user);
  }
});
