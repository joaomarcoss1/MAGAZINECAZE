import "server-only";
import { metric } from "@vercel/functions";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";
import type { OperationalJob } from "./jobs";

type ServiceDb = NonNullable<ReturnType<typeof createAdminClient>>;

export function monitoredCron(job: OperationalJob, run: (db: ServiceDb) => Promise<Response>) {
  return async (request: Request) => {
    if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
    const db = createAdminClient();
    if (!db) return Response.json({ error: "Banco indisponível." }, { status: 503 });
    const start = performance.now();
    let status = 500;
    try {
      const response = await run(db);
      status = response.status;
      return response;
    } finally {
      const duration = Math.round(performance.now() - start);
      metric("ops.job.run_ms", duration, { job, outcome: status < 300 ? "ok" : "error" });
      try {
        const saved = await db.rpc("record_operational_job", { p_job: job, p_duration: duration, p_status: status })
          .abortSignal(AbortSignal.timeout(1500));
        if (saved.error) throw saved.error;
      } catch {
        console.error(JSON.stringify({ event: "ops.job.record_error", job }));
      }
    }
  };
}
