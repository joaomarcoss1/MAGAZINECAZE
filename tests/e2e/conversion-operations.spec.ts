import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("cron registra falhas de configuração das conversões e a sondagem expõe as duas filas", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const service = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const admin = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const email = "operacao-" + randomUUID() + "@example.com";
  const password = "senha-teste-operacao-123";
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
  expect(created.error).toBeNull();
  const id = created.data.user!.id;
  const headers = { Authorization: "Bearer caze-test-cron" };
  try {
    expect((await service.from("profiles").update({ role: "admin" }).eq("id", id)).error).toBeNull();
    expect((await admin.auth.signInWithPassword({ email, password })).error).toBeNull();
    for (const [job, path] of [["ga4", "/api/cron/enviar-ga4"], ["meta", "/api/cron/enviar-meta"]]) {
      expect((await request.get(path)).status()).toBe(401);
      expect((await request.get(path, { headers })).status()).toBe(503);
      const failed = await admin.from("operational_job_health").select("http_status,failures_in_a_row").eq("job", job).single();
      expect(failed.error).toBeNull();
      expect(failed.data?.http_status).toBe(503);
      expect(failed.data?.failures_in_a_row).toBeGreaterThanOrEqual(1);
      expect((await service.rpc("record_operational_job", { p_job: job, p_duration: 10, p_status: 200 })).error).toBeNull();
      const recovered = await admin.from("operational_job_health").select("http_status,failures_in_a_row,succeeded_at").eq("job", job).single();
      expect(recovered.data).toMatchObject({ http_status: 200, failures_in_a_row: 0, succeeded_at: expect.any(String) });
    }
    expect((await request.get("/api/cron/sondar-operacao")).status()).toBe(401);
    const probe = await request.get("/api/cron/sondar-operacao", { headers });
    expect(probe.status()).toBe(200);
    expect((await probe.json()).queues).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "ga4", ready: expect.any(Number), attention: expect.any(Number) }),
      expect.objectContaining({ name: "meta", ready: expect.any(Number), attention: expect.any(Number) }),
      expect.objectContaining({ name: "fiscal", ready: expect.any(Number), attention: expect.any(Number) }),
      expect.objectContaining({ name: "fiscal_production", ready: expect.any(Number), attention: expect.any(Number) }),
      expect.objectContaining({ name: "fiscal_sandbox", ready: expect.any(Number), attention: expect.any(Number) }),
    ]));
    const legacy = await service.rpc("operational_status");
    expect(legacy.error).toBeNull();
    expect(legacy.data.queues).not.toContainEqual(expect.objectContaining({ name: "ga4" }));
  } finally {
    await service.auth.admin.deleteUser(id);
  }
});
