import { processFiscalCancellations } from "@/lib/fiscal/cancellation";
import { fiscalKind, focusSandboxRequest, focusSandboxSettings, reviewedFiscalPayload } from "@/lib/fiscal/focus";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const settings = focusSandboxSettings();
  const db = createAdminClient();
  if (!settings || !db) return Response.json({ error: "Homologação fiscal indisponível." }, { status: 503 });
  const claimed = await db.rpc("claim_fiscal_documents");
  if (claimed.error || !Array.isArray(claimed.data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });

  let failures = 0;
  for (const item of claimed.data) {
    try {
      const kind = fiscalKind.parse(item.kind);
      const payload = reviewedFiscalPayload(kind, item.payload, settings.account);
      if (!payload) throw new Error("Emitente da homologação divergente.");
      const before = await focusSandboxRequest(settings.token, kind, item.id);
      const owner = await db.from("orders").select("status").eq("id", item.order_id).single();
      if (owner.error) throw owner.error;
      const canSubmit = owner.data.status === "paid" && (!before || (before.status === "rejected" && item.status === "queued"));
      let state = before;
      if (canSubmit) {
        const started = await db.from("fiscal_documents").update({ status: "processing" }).eq("id", item.id).eq("attempts", item.attempts);
        if (started.error) throw started.error;
        state = await focusSandboxRequest(settings.token, kind, item.id, payload);
      }
      const status = state?.status === "processing" && item.attempts >= 18 ? "review" : state?.status ?? "blocked";
      const saved = await db.from("fiscal_documents").update({ status, provider_number: state?.number ?? null })
        .eq("id", item.id).eq("attempts", item.attempts);
      if (saved.error) throw saved.error;
    } catch {
      if (item.attempts >= 18) await db.from("fiscal_documents").update({ status: "review" }).eq("id", item.id).eq("attempts", item.attempts);
      failures++;
    }
  }
  const cancellations = await processFiscalCancellations(db, settings);
  failures += cancellations.failures;
  return Response.json({ checked: claimed.data.length, cancellations: cancellations.checked, failures }, { status: failures ? 503 : 200 });
}
