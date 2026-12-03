import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isProduction } from "@/lib/env";
import { store } from "@/lib/config";
import type { Order } from "@/lib/orders/types";
import type { PaymentInfo, PaymentProvider, PaymentStatus } from "./types";

/**
 * Integração com o Mercado Pago via API REST (sem SDK):
 *  - Pix: pagamento transparente (QR Code exibido na nossa página).
 *  - Cartão: Checkout Pro (página segura do Mercado Pago, parcelamento em até 12x).
 * Docs: https://www.mercadopago.com.br/developers/pt/reference
 */
const API = "https://api.mercadopago.com";

async function mp<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Mercado Pago: HTTP ${res.status}`);
  }
  return body as T;
}

function mapStatus(s: string): PaymentStatus {
  switch (s) {
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "cancelled":
      return "cancelled";
    case "refunded":
    case "charged_back":
      return "refunded";
    default:
      return "pending";
  }
}

const notificationUrl = () => `${store.url}/api/webhooks/mercadopago`;

export const mercadoPagoProvider: PaymentProvider = {
  name: "mercadopago",

  async createPix(order: Order) {
    const [first, ...rest] = order.customer.name.split(" ");
    const expires = order.reservationEndsAt ? new Date(order.reservationEndsAt) : new Date(Date.now() + 30 * 60_000);
    const p = await mp<{
      id: number;
      point_of_interaction: { transaction_data: { qr_code: string; qr_code_base64: string } };
    }>("/v1/payments", {
      method: "POST",
      idempotencyKey: `pix-${order.id}`,
      body: JSON.stringify({
        transaction_amount: order.totalCents / 100,
        description: `Pedido ${order.number} — ${store.name}`,
        payment_method_id: "pix",
        additional_info: { items: order.items.map((item) => ({ id: item.productId, title: item.title, quantity: item.quantity, unit_price: item.unitPriceCents / 100 })),
          payer: { first_name: first, last_name: rest.join(" ") || first, phone: { area_code: order.customer.phone.slice(0, 2), number: order.customer.phone.slice(2) },
            address: order.shippingAddress ? { zip_code: order.shippingAddress.cep, street_name: order.shippingAddress.street, street_number: order.shippingAddress.number } : undefined } },
        external_reference: order.id,
        notification_url: notificationUrl(),
        date_of_expiration: expires.toISOString().replace("Z", "-00:00"),
        payer: {
          email: order.customer.email,
          first_name: first,
          last_name: rest.join(" ") || first,
          identification: { type: "CPF", number: order.customer.cpf },
        },
      }),
    });
    return {
      paymentId: String(p.id),
      qrCode: p.point_of_interaction.transaction_data.qr_code,
      qrCodeBase64: p.point_of_interaction.transaction_data.qr_code_base64,
      expiresAt: expires.toISOString(),
    };
  },

  async createCardCheckout(order: Order) {
    const units = order.items.flatMap((item) => Array.from({ length: item.quantity }, () => item));
    let discount = order.discountCents;
    const chargedItems = discount ? units.map((item) => {
      const applied = Math.min(discount, item.unitPriceCents - 1);
      discount -= applied;
      return { ...item, quantity: 1, unitPriceCents: item.unitPriceCents - applied };
    }) : order.items;
    const pref = await mp<{ id: string; init_point: string }>("/checkout/preferences", {
      method: "POST",
      idempotencyKey: `pref-${order.id}`,
      body: JSON.stringify({
        external_reference: order.id,
        notification_url: notificationUrl(),
        expires: true,
        expiration_date_to: order.reservationEndsAt ?? new Date(Date.now() + 30 * 60_000).toISOString(),
        statement_descriptor: "MAGAZINECAZE",
        items: chargedItems.map((i) => ({
          id: i.productId,
          title: i.title,
          quantity: i.quantity,
          unit_price: i.unitPriceCents / 100,
          currency_id: "BRL",
        })),
        shipments: order.shippingCents ? { cost: order.shippingCents / 100, mode: "not_specified" } : undefined,
        payer: { email: order.customer.email, name: order.customer.name },
        payment_methods: {
          installments: store.maxInstallments,
          excluded_payment_types: ["ticket", "bank_transfer", "debit_card", "prepaid_card", "account_money"].map((id) => ({ id })),
        },
        back_urls: {
          success: `${store.url}/pedido/${order.id}`,
          pending: `${store.url}/pedido/${order.id}`,
          failure: `${store.url}/pedido/${order.id}?falha=1`,
        },
        auto_return: "approved",
      }),
    });
    return { paymentId: pref.id, checkoutUrl: pref.init_point };
  },

  async getPayment(paymentId: string): Promise<PaymentInfo> {
    return paymentInfo(await mp<GatewayPayment>(`/v1/payments/${encodeURIComponent(paymentId)}`));
  },
};

type GatewayPayment = {
  id: number; status: string; external_reference: string | null;
  transaction_amount: number; transaction_amount_refunded?: number;
  currency_id: string; payment_method_id: string; payment_type_id: string;
};

function paymentInfo(p: GatewayPayment): PaymentInfo {
  return { id: String(p.id), status: mapStatus(p.status), orderId: p.external_reference,
    totalCents: Math.round(p.transaction_amount * 100),
    refundedCents: Math.round((p.transaction_amount_refunded ?? 0) * 100),
    currency: p.currency_id, method: p.payment_method_id, paymentType: p.payment_type_id };
}

export async function searchMercadoPagoPayments(orderId: string) {
  const params = new URLSearchParams({ external_reference: orderId, sort: "date_created", criteria: "desc", limit: "20" });
  const response = await mp<{ results: GatewayPayment[] }>(`/v1/payments/search?${params}`);
  return response.results.map(paymentInfo).filter((p) => p.orderId === orderId);
}

export async function cancelMercadoPagoPayment(id: string) {
  await mp(`/v1/payments/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
}

export async function refundMercadoPagoPayment(id: string, amountCents: number | undefined, key: string) {
  return mp<{ status: string }>(`/v1/payments/${encodeURIComponent(id)}/refunds`, {
    method: "POST", idempotencyKey: key, body: JSON.stringify(amountCents === undefined ? {} : { amount: amountCents / 100 }),
  });
}

/**
 * Valida a assinatura do webhook (cabeçalho x-signature).
 * https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 */
export function verifyMercadoPagoSignature(opts: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string;
}): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return !isProduction(process.env) && process.env.NODE_ENV !== "production"; // em produção, o segredo é obrigatório
  if (!opts.xSignature) return false;
  const parts = Object.fromEntries(
    opts.xSignature.split(",").map((kv) => kv.split("=").map((s) => s.trim()) as [string, string]),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${opts.dataId.toLowerCase()};request-id:${opts.xRequestId ?? ""};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function createBrickPayment(order: Order, card: {
  token: string; payment_method_id: string; issuer_id?: string; installments: number;
}) {
  const p = await mp<GatewayPayment & { three_ds_info?: { external_resource_url?: string; creq?: string } }>(
    "/v1/payments", {
      method: "POST", idempotencyKey: `card-${order.id}`,
      body: JSON.stringify({
        ...card, transaction_amount: order.totalCents / 100,
        payer: { email: order.customer.email, identification: { type: "CPF", number: order.customer.cpf } },
        external_reference: order.id, notification_url: notificationUrl(),
        three_d_secure_mode: "optional", capture: true, binary_mode: false,
        additional_info: { items: order.items.map((item) => ({
          id: item.productId, title: item.title, quantity: item.quantity, unit_price: item.unitPriceCents / 100,
        })) },
      }),
    },
  );
  const data = p.three_ds_info;
  const url = data?.external_resource_url;
  return { payment: paymentInfo(p), challenge: url && /^https:\/\//.test(url) && data?.creq
    ? { externalResourceURL: url, creq: data.creq } : null };
}
export async function cardAttemptBucket(token: string) {
  const card = await mp<{ first_six_digits?: string; last_four_digits?: string; expiration_month?: number; expiration_year?: number }>(
    `/v1/card_tokens/${encodeURIComponent(token)}`,
  );
  if (!/^\d{6,8}$/.test(card.first_six_digits ?? "") || !/^\d{4}$/.test(card.last_four_digits ?? "") ||
    !Number.isInteger(card.expiration_month) || !Number.isInteger(card.expiration_year)) {
    throw new Error("Token sem metadados de cartão.");
  }
  return [card.first_six_digits, card.last_four_digits, card.expiration_month, card.expiration_year].join(":");
}
