import "server-only";
import { cookiePolicyVersion } from "@/lib/cookie-consent";
import type { MetaBrowser } from "@/lib/analytics/meta";
import type { Campaign } from "@/lib/campaign";
import { randomUUID } from "node:crypto";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { products as seedProducts } from "@/lib/catalog/seed";
import type { OrderSearch } from "./admin-filters";
import type { Order, OrderItem, OrderStatus, PaymentMethod } from "./types";

/**
 * Persistência de pedidos.
 * - Com Supabase: tabelas orders / order_items e a função SQL mark_order_paid (atômica e idempotente).
 * - Modo demonstração: memória do processo (some ao reiniciar o servidor).
 */

type Mem = { orders: Map<string, Order>; checkout: Map<string, { id: string; digest: string }>; claims: Set<string> };
const g = globalThis as unknown as { __cazeMem?: Mem };
const mem: Mem = (g.__cazeMem ??= { orders: new Map(), checkout: new Map(), claims: new Set() });

export function newOrderNumber(): string {
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  const r = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `CZ-${t}${r}`;
}

type OrderRow = {
  id: string;
  number: string;
  status: Order["status"];
  user_id: string | null;
  customer: Order["customer"];
  shipping_address: Order["shippingAddress"];
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  shipping_service?: Order["shippingService"];
  total_cents: number;
  payment_method: Order["paymentMethod"];
  payment_id: string | null;
  refunded_cents?: number;
  payment_data: { pix?: Order["pix"]; checkoutUrl?: string; cardChallenge?: Order["cardChallenge"] } | null;
  created_at: string;
  paid_at: string | null;
  fulfillment_status?: Order["fulfillmentStatus"];
  shipped_at?: string | null;
  tracking_code?: string | null;
  reserved_until: string | null;
  order_items?: Array<{
    product_id: string;
    variant_id?: string | null;
    variant_sku?: string | null;
    slug: string;
    title: string;
    type: OrderItem["type"];
    unit_price_cents: number;
    quantity: number;
  }>;
};

function rowToOrder(r: OrderRow): Order {
  return {
    id: r.id,
    number: r.number,
    status: r.status,
    userId: r.user_id,
    customer: r.customer,
    shippingAddress: r.shipping_address,
    items: (r.order_items ?? []).map((i) => ({
      productId: i.product_id,
      variantId: i.variant_id ?? undefined,
      variantSku: i.variant_sku ?? undefined,
      slug: i.slug,
      title: i.title,
      type: i.type,
      unitPriceCents: i.unit_price_cents,
      quantity: i.quantity,
    })),
    subtotalCents: r.subtotal_cents,
    discountCents: r.discount_cents,
    shippingCents: r.shipping_cents,
    shippingService: r.shipping_service,
    totalCents: r.total_cents,
    paymentMethod: r.payment_method,
    paymentId: r.payment_id,
    refundedCents: r.status === "refunded" ? r.total_cents : r.refunded_cents ?? 0,
    pix: r.payment_data?.pix ?? null,
    checkoutUrl: r.payment_data?.checkoutUrl ?? null,
    cardChallenge: r.payment_data?.cardChallenge ?? null,
    createdAt: r.created_at,
    paidAt: r.paid_at,
    fulfillmentStatus: r.fulfillment_status,
    shippedAt: r.shipped_at,
    trackingCode: r.tracking_code,
    reservationEndsAt: r.reserved_until,
  };
}

export async function createOrder(
  data: Omit<Order, "id" | "number" | "createdAt" | "paidAt" | "status" | "paymentId" | "pix" | "checkoutUrl" | "reservationEndsAt">,
  key: string, digest: string,
  attribution: {
    coupon?: string; affiliate?: string | null; campaign?: Campaign | null; visit?: string; ga4Visitor?: string;
    meta?: MetaBrowser; browserPixels?: { visitor: string; meta: boolean; tiktok: boolean };
  } = {},
): Promise<Order> {
  const { coupon, affiliate, campaign, visit, ga4Visitor, meta, browserPixels } = attribution;
  const db = createAdminClient();
  if (!db) {
    if (coupon) throw new CheckoutConflict("Cupons exigem o catálogo conectado ao Supabase.");
    const replay = await findCheckoutOrder(key, digest);
    if (replay) return replay;
    const order: Order = {
      ...data,
      id: randomUUID(),
      number: newOrderNumber(),
      status: "pending",
      paymentId: null,
      pix: null,
      checkoutUrl: null,
      createdAt: new Date().toISOString(),
      paidAt: null,
      reservationEndsAt: null,
    };
    const existing = mem.checkout.get(key);
    if (existing) {
      if (existing.digest !== digest) throw new CheckoutConflict("Dados diferentes para a mesma tentativa.");
      return mem.orders.get(existing.id)!;
    }
    mem.orders.set(order.id, order);
    mem.checkout.set(key, { id: order.id, digest });
    return order;
  }

  const attributed = coupon ? "create_checkout_with_coupon" : "create_checkout_order";
  const operation = browserPixels ? "create_checkout_with_browser_purchases"
    : ga4Visitor || meta ? "create_checkout_with_conversions"
    : visit ? "create_checkout_with_visit" : campaign ? "create_checkout_with_campaign" : attributed;
  const { data: id, error } = await db.rpc(operation, {
    p_order: {
      number: newOrderNumber(), user_id: data.userId, customer: data.customer,
      shipping_address: data.shippingAddress, subtotal_cents: data.subtotalCents,
      discount_cents: data.discountCents, shipping_cents: data.shippingCents, shipping_service: data.shippingService,
      total_cents: data.totalCents, payment_method: data.paymentMethod, affiliate_code: affiliate,
    },
    p_items: data.items.map((i) => ({
      product_id: i.productId, variant_id: i.variantId, variant_sku: i.variantSku, slug: i.slug, title: i.title,
      type: i.type, unit_price_cents: i.unitPriceCents, quantity: i.quantity,
    })),
    p_key: key, p_digest: digest, ...(coupon ? { p_coupon: coupon } : {}), ...(campaign ? { p_tags: campaign } : {}), ...(visit ? { p_visit: visit } : {}),
    ...(ga4Visitor || meta || browserPixels ? { p_analytics_visitor: ga4Visitor, p_policy: cookiePolicyVersion } : {}),
    ...(meta ? { p_user_agent: meta.userAgent, p_fbp: meta.fbp, p_fbc: meta.fbc } : {}),
    ...(meta || browserPixels ? { p_marketing_visitor: browserPixels?.visitor ?? meta?.visitor } : {}),
    ...(browserPixels ? { p_meta_pixel: browserPixels.meta, p_tiktok_pixel: browserPixels.tiktok } : {}),
  });
  if (error?.code === "P0001") throw new CheckoutConflict("Estoque insuficiente.");
  if (error?.code === "P0003") throw new CheckoutConflict("Cupom indisponível para este pedido.");
  if (error?.code === "P0044") throw new CheckoutConflict("Não foi possível concluir o pedido com estes dados.");
  if (error?.code === "P0002") throw new CheckoutConflict("Dados diferentes para a mesma tentativa.");
  if (error || typeof id !== "string") throw new Error("Falha ao criar o pedido.");
  const order = await getOrder(id);
  if (!order) throw new Error("Não foi possível recuperar o pedido.");
  return order;
}

export class CheckoutConflict extends Error {}

export async function findCheckoutOrder(key: string, digest: string): Promise<Order | null> {
  const db = createAdminClient();
  if (!db) {
    const saved = mem.checkout.get(key);
    if (saved && saved.digest !== digest) throw new CheckoutConflict("Dados diferentes para a mesma tentativa.");
    return saved ? mem.orders.get(saved.id) ?? null : null;
  }
  const { data, error } = await db.from("orders").select("*, order_items(*)").eq("checkout_key", key).maybeSingle();
  if (error) throw new Error("Não foi possível verificar a tentativa.");
  if (data && data.checkout_digest !== digest) throw new CheckoutConflict("Dados diferentes para a mesma tentativa.");
  return data ? rowToOrder(data as OrderRow) : null;
}

export async function claimCheckoutPayment(id: string): Promise<boolean> {
  const db = createAdminClient();
  if (!db) {
    if (mem.claims.has(id) || mem.orders.get(id)?.paymentId) return false;
    mem.claims.add(id);
    return true;
  }
  const { data, error } = await db.rpc("claim_checkout_payment", { p_order: id });
  if (error) throw new Error("Não foi possível iniciar o pagamento.");
  return data === true;
}

export async function attachPayment(
  orderId: string,
  payment: { paymentId: string; pix?: Order["pix"]; checkoutUrl?: string; cardChallenge?: Order["cardChallenge"] },
): Promise<void> {
  const db = createAdminClient();
  if (!db) {
    const o = mem.orders.get(orderId);
    if (o) mem.orders.set(orderId, { ...o, paymentId: payment.paymentId, pix: payment.pix ?? null, checkoutUrl: payment.checkoutUrl ?? null });
    return;
  }
  const { error } = await db
    .from("orders")
    .update({ payment_id: payment.paymentId, payment_data: { pix: payment.pix, checkoutUrl: payment.checkoutUrl, cardChallenge: payment.cardChallenge } })
    .eq("id", orderId).eq("status", "pending");
  if (error) throw new Error("Não foi possível salvar o pagamento.");
}

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = createAdminClient();
  if (!db) return mem.orders.get(id) ?? null;
  const { data } = await db.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  return data ? rowToOrder(data as OrderRow) : null;
}

type OrderFilters = { status?: OrderStatus; method?: PaymentMethod; from?: string; before?: string; search?: OrderSearch };

export function filteredOrderQuery<Columns extends string>(
  db: NonNullable<ReturnType<typeof createAdminClient>>, columns: Columns, filters: OrderFilters,
) {
  let query = db.from("orders").select(columns);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.method) query = query.eq("payment_method", filters.method);
  if (filters.from) query = query.gte("created_at", filters.from);
  if (filters.before) query = query.lt("created_at", filters.before);
  if (filters.search) query = query.eq(filters.search.field, filters.search.value);
  return query;
}

export async function listOrders(opts: OrderFilters & { limit?: number; offset?: number } = {}): Promise<Order[]> {
  const db = createAdminClient();
  const offset = opts.offset ?? 0;
  const limit = opts.limit ?? 100;
  if (!db) {
    return [...mem.orders.values()]
      .filter((o) => (!opts.status || o.status === opts.status) && (!opts.method || o.paymentMethod === opts.method)
        && (!opts.from || o.createdAt >= opts.from) && (!opts.before || o.createdAt < opts.before))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .slice(offset, offset + limit);
  }
  const q = filteredOrderQuery(db, "*, order_items(*)", opts).order("created_at", { ascending: false })
    .order("id", { ascending: false }).range(offset, offset + limit - 1);
  const { data } = await q;
  return ((data ?? []) as OrderRow[]).map(rowToOrder);
}

export async function listCustomerOrders(): Promise<Order[]> {
  const db = await createClient();
  if (!db) return [];
  const { data } = await db.rpc("my_customer_orders").select("*, order_items(*)")
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
  return ((data ?? []) as OrderRow[]).map(rowToOrder);
}

/**
 * Marca como pago de forma idempotente (webhooks podem chegar repetidos),
 * libera os produtos digitais e atualiza vendas/estoque.
 * Retorna true apenas na primeira confirmação.
 */
export async function markOrderPaid(orderId: string, paymentId: string | null): Promise<boolean> {
  const db = createAdminClient();
  if (!db) {
    const o = mem.orders.get(orderId);
    if (!o || o.status !== "pending") return false;
    mem.orders.set(orderId, { ...o, status: "paid", paidAt: new Date().toISOString(), paymentId: paymentId ?? o.paymentId });
    for (const item of o.items) {
      const p = seedProducts.find((s) => s.id === item.productId);
      if (p) {
        p.soldCount += item.quantity;
        if (p.stock !== null) p.stock = Math.max(0, p.stock - item.quantity);
      }
    }
    return true;
  }
  const { data, error } = await db.rpc("mark_order_paid", { p_order: orderId, p_payment: paymentId });
  if (error) throw new Error(`mark_order_paid: ${error.message}`);
  return Boolean(data);
}

export async function setOrderStatus(orderId: string, status: "cancelled" | "expired" | "refunded", paymentId: string | null = null): Promise<void> {
  const db = createAdminClient();
  if (!db) {
    const o = mem.orders.get(orderId);
    if (o && o.status === "pending") mem.orders.set(orderId, { ...o, status });
    return;
  }
  const { error } = await db.rpc("close_checkout_order", { p_order: orderId, p_status: status, p_payment: paymentId });
  if (error) throw new Error("Não foi possível atualizar a situação do pedido.");
}

export async function syncOrderRefund(id: string, paymentId: string, amount: number | null, full: boolean) {
  const db = createAdminClient();
  if (!db) {
    if (full) await setOrderStatus(id, "refunded", paymentId);
    return true;
  }
  const result = await db.rpc("sync_checkout_refund", { p_order: id, p_payment: paymentId, p_amount: amount, p_full: full });
  if (result.error) throw new Error("Não foi possível sincronizar o reembolso.");
  return result.data === true;
}

export async function getOrderEvents(id: string) {
  const db = createAdminClient();
  if (!db) return [];
  const { data, error } = await db.from("order_events").select("id,status,occurred_at")
    .eq("order_id", id).order("occurred_at").order("id");
  if (error) throw new Error("Não foi possível carregar o histórico do pedido.");
  return data as { id: number; status: import("./types").OrderEventStatus; occurred_at: string }[];
}
