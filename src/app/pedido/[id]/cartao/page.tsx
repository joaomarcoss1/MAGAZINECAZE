import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cardCookie, validCardSession } from "@/lib/payments/card-session";
import { CardBrick } from "@/components/checkout/card-brick";
import { getOrder } from "@/lib/orders/store";
import { store } from "@/lib/config";

export const metadata = { title: "Pagamento com cartão", robots: { index: false } };

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY ||
    !validCardSession(id, (await cookies()).get(cardCookie)?.value)) notFound();
  const order = await getOrder(id);
  if (!order || order.paymentMethod !== "card" || order.checkoutUrl) notFound();
  return (
    <div className="container-page max-w-xl space-y-5 py-10">
      <h1 className="text-3xl font-extrabold">Pagamento com cartão</h1>
      {order.status === "pending" || order.paymentId ? <CardBrick id={id} total={order.totalCents}
        maxInstallments={store.maxInstallments} initial={order.paymentId ? { paymentId: order.paymentId, challenge: order.cardChallenge } : null} />
        : <p>Esta tentativa foi encerrada.</p>}
      <Link href={`/pedido/${id}`} className="font-semibold text-brand-700 underline">Acompanhar pedido</Link>
    </div>
  );
}
