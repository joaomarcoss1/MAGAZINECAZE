import { createAdminClient } from "@/lib/supabase/server";
import { validCron } from "@/lib/security/cron";
import { store } from "@/lib/config";
import { cartWhatsAppSettings, sendCartWhatsApp } from "@/lib/notifications/whatsapp";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Recipient = { cart_revision: string; stage: number; channel: "email" | "whatsapp"; contact: string; token: string };

export async function GET(request: Request) {
  if (!validCron(request)) return new Response(null, { status: 401 });
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  const whatsapp = cartWhatsAppSettings();
  const emailEnabled = Boolean(apiKey && from && process.env.CART_RECOVERY_EMAIL_ENABLED === "1");
  const whatsappEnabled = whatsapp.success && process.env.CART_RECOVERY_WHATSAPP_ENABLED === "1";
  const db = createAdminClient();
  if (!db || (!emailEnabled && !whatsappEnabled)) {
    return Response.json({ error: "Lembretes de carrinho indisponíveis." }, { status: 503 });
  }

  const jobs = await db.rpc("claim_cart_recovery_jobs", { p_email: emailEnabled, p_whatsapp: whatsappEnabled });
  if (jobs.error || !Array.isArray(jobs.data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });
  let failures = 0;
  for (const job of jobs.data) {
    try {
      const eligible = await db.rpc("cart_recovery_contacts", {
        p_now: new Date().toISOString(), p_email: emailEnabled, p_whatsapp: whatsappEnabled, p_user: job.user_id,
      });
      if (eligible.error) throw eligible.error;
      const recipient = (eligible.data as Recipient[] | null)?.find((row) =>
        row.cart_revision === job.cart_revision && row.stage === job.stage && row.channel === job.channel);
      if (recipient) {
        const cart = new URL("/carrinho", store.url).href;
        const cancel = new URL("/lembretes/" + recipient.token, store.url);
        if (recipient.channel === "whatsapp" && whatsapp.success) {
          cancel.searchParams.set("canal", "whatsapp");
          const sent = await sendCartWhatsApp(whatsapp.data, recipient.contact, [cart, cancel.href]);
          if (!sent) throw new Error("Não foi possível enviar o WhatsApp.");
        }
        if (recipient.channel === "email") {
          const oneClick = new URL("/api/lembretes/cancelar/" + recipient.token, store.url).href;
          const sent = await fetch("https://api.resend.com/emails", {
            method: "POST",
            signal: AbortSignal.timeout(3000),
            headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json", "Idempotency-Key": "cart-reminder/" + job.id },
            body: JSON.stringify({
              from, to: [recipient.contact], subject: "Seu carrinho na Magazine Cazé",
              text: ["Abra a loja para conferir os itens do seu carrinho e continuar a compra.", cart, "", "Cancelar lembretes por e-mail", cancel.href].join("\n"),
              headers: { "List-Unsubscribe": "<" + oneClick + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
            }),
          });
          if (!sent.ok) throw new Error("Não foi possível enviar o lembrete.");
        }
      }
      const done = await db.from("cart_recovery_jobs").update({ processed_at: new Date().toISOString() }).eq("id", job.id);
      if (done.error) failures++;
    } catch {
      failures++;
    }
  }
  return Response.json({ checked: jobs.data.length, failures }, { status: failures ? 503 : 200 });
}
