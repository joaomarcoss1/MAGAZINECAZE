import type { ProductType } from "@/lib/catalog/types";
import type { Address, Customer } from "@/lib/validators";

export type OrderStatus = "pending" | "paid" | "cancelled" | "refunded" | "expired";
export type PaymentMethod = "pix" | "card";

export interface OrderItem {
  productId: string;
  variantId?: string;
  variantSku?: string;
  slug: string;
  title: string;
  type: ProductType;
  unitPriceCents: number;
  quantity: number;
}

export interface PixData {
  qrCode: string;
  qrCodeBase64: string | null;
  expiresAt: string;
}

export const fulfillmentLabels = { paid: "Pago", separating: "Em separação", shipped: "Enviado", delivered: "Entregue", returned: "Devolvido" } as const;
export type FulfillmentStatus = keyof typeof fulfillmentLabels;

export const trackingLabels = {
  shipped: "Pedido enviado",
  delivered: "Pedido entregue",
  undelivered: "Entrega não concluída",
  paused: "Entrega requer atenção",
  suspended: "Entrega suspensa",
  shipment_cancelled: "Envio cancelado",
} as const;
export const orderEventLabels = { ...fulfillmentLabels, ...trackingLabels };
export type OrderEventStatus = keyof typeof orderEventLabels;

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  userId: string | null;
  customer: Customer;
  shippingAddress: Address | null;
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  shippingService?: { id: string; name: string; carrier: string; priceCents: number; carrierPriceCents?: number; originCep?: string; sandbox?: boolean; days: number | null; packages?: unknown[] };
  totalCents: number;
  paymentMethod: PaymentMethod;
  paymentId: string | null;
  refundedCents?: number;
  cardChallenge?: { externalResourceURL: string; creq: string } | null;
  pix: PixData | null;
  checkoutUrl: string | null;
  createdAt: string;
  paidAt: string | null;
  fulfillmentStatus?: FulfillmentStatus | null;
  shippedAt?: string | null;
  trackingCode?: string | null;
  reservationEndsAt: string | null;
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "Aguardando pagamento",
  paid: "Pago",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
  expired: "Expirado",
};
