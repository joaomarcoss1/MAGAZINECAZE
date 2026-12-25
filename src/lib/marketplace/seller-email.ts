import "server-only";
import { store } from "@/lib/config";

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const copy = {
  aprovado: { subject: "Sua loja foi aprovada", body: "Sua loja foi aprovada. Você já pode cadastrar produtos no painel do vendedor." },
  recusado: { subject: "Cadastro de loja não aprovado", body: "Não pudemos aprovar o cadastro da sua loja. Você pode corrigir os dados e enviar de novo." },
  suspenso: { subject: "Sua loja foi suspensa", body: "Sua loja foi suspensa e os produtos saíram do ar. Responda este e-mail para regularizar." },
} as const;

/** Avisa o vendedor sobre a análise da loja. Sem Resend configurado, não envia e devolve false. */
export async function sendSellerReviewEmail(input: { to: string; storeName: string; decision: keyof typeof copy; note?: string; sellerId: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!apiKey || !from) return false;
  const { subject, body } = copy[input.decision];
  const panel = new URL("/vendedor", store.url).href;
  const lines = [`Olá, ${input.storeName}.`, body, input.note ? `Motivo: ${input.note}` : "", `Painel do vendedor: ${panel}`].filter(Boolean);
  const html = `<div style="font-family:Arial,sans-serif;color:#20262d;max-width:560px">
<p style="color:#0f4772;font-weight:700">${escape(store.name)}</p>
${lines.slice(0, -1).map((line) => `<p>${escape(line)}</p>`).join("\n")}
<p><a href="${escape(panel)}" style="color:#0f4772">Abrir o painel do vendedor</a></p></div>`;
  try {
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json",
        "Idempotency-Key": `magazine-caze/seller-review/${input.sellerId}/${input.decision}/${Date.now().toString().slice(0, -5)}` },
      body: JSON.stringify({ from, to: [input.to], subject: `${subject} | ${store.name}`, html, text: lines.join("\n\n") }),
      signal: AbortSignal.timeout(3000),
    });
    return sent.ok;
  } catch {
    return false;
  }
}
