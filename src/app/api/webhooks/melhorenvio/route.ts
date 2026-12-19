import { createAdminClient } from "@/lib/supabase/server";
import { readTrackingBody, trackingEvent, verifyTrackingSignature } from "@/lib/shipping/tracking-webhook";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.MELHOR_ENVIO_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhook indisponível." }, { status: 503 });
  const signature = request.headers.get("x-me-signature");
  if (!signature) return Response.json({ error: "Assinatura inválida." }, { status: 401 });

  const raw = await readTrackingBody(request).catch(() => null);
  if (!raw) return Response.json({ error: "Corpo inválido ou acima do limite." }, { status: 413 });
  if (!verifyTrackingSignature(raw, signature, secret)) {
    return Response.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  let json: unknown;
  try { json = JSON.parse(raw.toString("utf8")); }
  catch { return Response.json({ error: "JSON inválido." }, { status: 400 }); }
  const parsed = trackingEvent.safeParse(json);
  if (!parsed.success) return Response.json({ ignored: true });
  const { event, data } = parsed.data;

  try {
    const db = createAdminClient();
    if (!db) throw new Error("Banco indisponível.");
    const result = await db.rpc("apply_shipping_event", {
      p_label: data.id, p_sandbox: process.env.MELHOR_ENVIO_SANDBOX !== "0", p_event: event.slice("order.".length),
      p_tracking: data.tracking, p_posted_at: data.posted_at ?? null,
    });
    if (result.error) throw result.error;
    return Response.json({ ok: true });
  } catch {
    console.error("[webhook melhor envio] falha ao atualizar a entrega");
    return Response.json({ error: "Não foi possível atualizar a entrega." }, { status: 503 });
  }
}
