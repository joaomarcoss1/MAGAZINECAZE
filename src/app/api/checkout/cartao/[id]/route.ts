import { cookies } from "next/headers";
import { z } from "zod";
import { store } from "@/lib/config";
import { attachPayment, claimCheckoutPayment, getOrder } from "@/lib/orders/store";
import { cardCookie, validCardSession } from "@/lib/payments/card-session";
import { cardAttemptBucket, createBrickPayment } from "@/lib/payments/mercadopago";
import { limitRequest } from "@/lib/security/limits";
import { observePaymentResponse, type PaymentTrace } from "@/lib/payments/telemetry";
import { syncPayment } from "@/lib/payments/sync";

const form = z.object({
  token: z.string().min(16).max(256),
  payment_method_id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  issuer_id: z.string().regex(/^\d{1,16}$/).optional(),
  installments: z.number().int().min(1).max(12),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return observePaymentResponse("card", (trace) => payByCard(request, id, trace));
}

async function payByCard(request: Request, id: string, trace: PaymentTrace) {
  const credential = (await cookies()).get(cardCookie)?.value;
  if (!process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || !validCardSession(id, credential)) return new Response(null, { status: 403 });
  const parsed = form.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.installments > store.maxInstallments) {
    return Response.json({ error: "Confira os dados do cartão e o parcelamento." }, { status: 422 });
  }
  const order = await getOrder(id);
  if (!order || order.paymentMethod !== "card" || order.checkoutUrl) return new Response(null, { status: 404 });
  trace.orderId = order.id;
  if (order.paymentId) {
    trace.replay = true;
    return Response.json({ paymentId: order.paymentId, challenge: order.cardChallenge });
  }
  const limited = await limitRequest(request, "checkout-cpf", order.customer.cpf);
  if (limited) return limited;
  if (order.status !== "pending") return new Response(null, { status: 409 });
  try {
    const cardLimited = await limitRequest(request, "checkout-card", await cardAttemptBucket(parsed.data.token));
    if (cardLimited) return cardLimited;
  } catch {
    return Response.json({ error: "Não foi possível validar o cartão. Use o pagamento externo." }, { status: 503 });
  }
  if (!(await claimCheckoutPayment(id))) {
    return Response.json({ error: "O pagamento já está em processamento ou o pedido expirou." }, { status: 409 });
  }
  try {
    const result = await createBrickPayment(order, parsed.data);
    if (result.payment.orderId !== order.id || result.payment.totalCents !== order.totalCents ||
      result.payment.currency !== "BRL" || result.payment.paymentType !== "credit_card") {
      return Response.json({ error: "Não foi possível validar o pagamento." }, { status: 502 });
    }
    await attachPayment(id, { paymentId: result.payment.id, cardChallenge: result.challenge });
    await syncPayment(result.payment);
    return Response.json({ paymentId: result.payment.id, challenge: result.challenge });
  } catch {
    return Response.json({ error: "O resultado do pagamento é incerto. Consulte o pedido antes de tentar novamente." }, { status: 502 });
  }
}
