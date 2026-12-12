import "server-only";
import { getOrder, markOrderPaid, setOrderStatus, syncOrderRefund } from "@/lib/orders/store";
import type { PaymentInfo } from "./types";

export async function syncPayment(payment: PaymentInfo, expiredPix = false) {
  if (!payment.orderId) return false;
  const order = await getOrder(payment.orderId);
  if (!order || payment.totalCents !== order.totalCents || payment.currency !== "BRL" ||
    (order.paymentMethod === "pix" ? payment.method !== "pix" : payment.paymentType !== "credit_card")) {
    return false;
  }
  if (order.status === "paid" && order.paymentId !== payment.id) return false;
  if (order.paymentMethod === "pix" && order.paymentId && order.paymentId !== payment.id) return false;
  if (payment.status === "refunded") return syncOrderRefund(order.id, payment.id, null, true);
  if (payment.status === "approved") {
    const amount = payment.refundedCents ?? 0;
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > order.totalCents) return false;
    if (amount > 0) return syncOrderRefund(order.id, payment.id, amount, amount === order.totalCents);
    await markOrderPaid(order.id, payment.id);
  } else if ((order.paymentMethod === "pix" || !order.checkoutUrl) && (payment.status === "cancelled" || payment.status === "rejected")) {
    await setOrderStatus(order.id, expiredPix ? "expired" : "cancelled", payment.id);
  }
  return true;
}
