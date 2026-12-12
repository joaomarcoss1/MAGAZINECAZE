import "server-only";
import { z } from "zod";
import { fiscalKind, focusRequest, focusSettings, requestFiscalCancellation, reviewedFiscalPayload } from "./focus";
import type { createAdminClient } from "@/lib/supabase/server";

const itemSchema = z.object({
  id: z.uuid(), order_id: z.uuid(), environment: z.enum(["sandbox", "production"]),
  provider_number: z.string().nullable(), kind: fiscalKind, payload: z.unknown(), cancel_reason: z.string(),
  cancel_sent_at: z.string().nullable(), cancel_attempts: z.number().int().positive(),
});
const maxAttempts = 6;

export async function processFiscalCancellations(
  db: NonNullable<ReturnType<typeof createAdminClient>>,
  settings: NonNullable<ReturnType<typeof focusSettings>>,
) {
  const claimed = await db.rpc("claim_fiscal_cancellations_in", { p_environment: settings.environment });
  if (claimed.error || !Array.isArray(claimed.data)) return { checked: 0, failures: 1 };
  let failures = 0;
  for (const entry of claimed.data) {
    const parsed = itemSchema.safeParse(entry);
    if (!parsed.success) { failures++; continue; }
    const item = parsed.data;
    const save = (fields: Record<string, unknown>) => db.from("fiscal_documents").update(fields)
      .eq("id", item.id).eq("environment", settings.environment).eq("status", "authorized").eq("cancel_attempts", item.cancel_attempts);
    try {
      const production = settings.environment === "production";
      if (item.environment !== settings.environment || (production && item.kind !== "nfe") ||
        !reviewedFiscalPayload(item.kind, item.payload, settings.account)) throw new Error("Documento fiscal divergente.");
      const before = await focusRequest(settings.environment, settings.token, item.kind, item.id, undefined,
        production ? { account: settings.account, number: item.provider_number } : undefined);
      let state: "cancelled" | "rejected" | "checking" = before?.status === "cancelled" ? "cancelled" : "checking";
      if (before?.status === "authorized" && !item.cancel_sent_at) {
        if (production) {
          const order = await db.from("orders").select("status").eq("id", item.order_id).single();
          if (order.error || order.data.status !== "refunded") throw new Error("Reembolso integral indisponível.");
        }
        const claimed = await save({ cancel_sent_at: new Date().toISOString(), cancel_status: "checking" })
          .is("cancel_sent_at", null).select("id").maybeSingle();
        if (claimed.error) throw claimed.error;
        if (!claimed.data) continue;
        state = await requestFiscalCancellation(settings.environment, settings.token, item.kind, item.id, item.cancel_reason);
      }
      const result = await save(state === "cancelled"
        ? { status: "cancelled", cancel_status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: null }
        : { cancel_status: state === "checking" && item.cancel_attempts >= maxAttempts ? "review" : state });
      if (result.error) throw result.error;
    } catch {
      if (item.cancel_attempts >= maxAttempts) await save({ cancel_status: "review" });
      failures++;
    }
  }
  return { checked: claimed.data.length, failures };
}
