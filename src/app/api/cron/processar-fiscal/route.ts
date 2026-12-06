import { processFiscalCancellations } from "@/lib/fiscal/cancellation";
import { fiscalKind, fiscalPayloadMatchesBuyer, focusRequest, focusSettings, maySubmitFiscal, reviewedFiscalPayload } from "@/lib/fiscal/focus";
import { monitoredCron } from "@/lib/operations/monitored-cron";

export const maxDuration = 60;

export const GET = monitoredCron("fiscal", async (db) => {
  const settings = focusSettings();
  if (!settings) return Response.json({ error: "Integração fiscal indisponível." }, { status: 503 });
  const production = settings.environment === "production";
  const claimed = await db.rpc("claim_fiscal_documents_in", { p_environment: settings.environment });
  if (claimed.error || !Array.isArray(claimed.data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });

  let failures = 0;
  for (const item of claimed.data) {
    try {
      const kind = fiscalKind.parse(item.kind);
      const payload = reviewedFiscalPayload(kind, item.payload, settings.account);
      if (!payload || item.environment !== settings.environment) throw new Error("Documento fiscal divergente.");
      const owner = await db.from("orders").select("status,customer").eq("id", item.order_id).single();
      if (owner.error) throw owner.error;
      const before = await focusRequest(settings.environment, settings.token, kind, item.id);
      const canSubmit = maySubmitFiscal(settings.environment, owner.data.status, item.status, before?.status);
      let state = before;
      if (canSubmit) {
        if (production && !fiscalPayloadMatchesBuyer(kind, payload, owner.data.customer?.cpf ?? "")) {
          throw new Error("Destinatário da nota não corresponde ao pedido.");
        }
        const started = await db.from("fiscal_documents").update({ status: "processing" })
          .eq("id", item.id).eq("attempts", item.attempts).select("id").maybeSingle();
        if (started.error) throw started.error;
        if (!started.data) continue;
        state = await focusRequest(settings.environment, settings.token, kind, item.id, payload);
      }
      const unresolved = state?.status === "processing" || (!state && production && item.status === "processing");
      const status = unresolved ? item.attempts >= 18 ? "review" : "processing" : state?.status ?? "blocked";
      const saved = await db.from("fiscal_documents").update({ status, provider_number: state?.number ?? null })
        .eq("id", item.id).eq("attempts", item.attempts);
      if (saved.error) throw saved.error;
    } catch {
      if (item.attempts >= 18) await db.from("fiscal_documents").update({ status: "review" }).eq("id", item.id).eq("attempts", item.attempts);
      failures++;
    }
  }
  const cancellations = production ? { checked: 0, failures: 0 } : await processFiscalCancellations(db, settings);
  failures += cancellations.failures;
  return Response.json({ checked: claimed.data.length, cancellations: cancellations.checked, failures }, { status: failures ? 503 : 200 });
});
