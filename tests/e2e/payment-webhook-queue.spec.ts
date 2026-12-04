import { randomInt } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("fila de pagamentos preserva evento novo recebido durante a execução", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  expect((await request.get("/api/cron/processar-pagamentos")).status()).toBe(401);
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const anon = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const id = String(Date.now()) + randomInt(10000, 100000);
  expect((await anon.rpc("enqueue_payment_webhook", { p_payment: id })).error).not.toBeNull();
  const enqueue = async () => expect((await db.rpc("enqueue_payment_webhook", { p_payment: id })).error).toBeNull();
  const claim = async () => {
    const result = await db.rpc("claim_payment_webhook_jobs");
    expect(result.error).toBeNull();
    return result.data.find((row: { payment_id: string }) => row.payment_id === id);
  };
  const finish = async (job: { revision: number; lease_id: string }) => {
    const result = await db.rpc("finish_payment_webhook", { p_payment: id, p_revision: job.revision, p_lease: job.lease_id, p_ok: true });
    expect(result.error).toBeNull();
    return result.data;
  };

  await enqueue();
  const first = await claim();
  expect(first?.revision).toBe(1);
  await enqueue();
  expect(await claim()).toBeUndefined();
  expect(await finish(first)).toBe(true);
  const second = await claim();
  expect(second?.revision).toBe(2);
  expect(await finish(first)).toBe(false);
  expect(await finish(second)).toBe(true);
  expect(await claim()).toBeUndefined();
});
