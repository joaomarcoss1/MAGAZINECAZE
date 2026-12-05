import { createHmac } from "node:crypto";
import { z } from "zod";

const cents = z.number().int().nonnegative();
export const ga4Purchase = z.object({
  visitor: z.uuid(),
  order_id: z.uuid(),
  event_key: z.uuid().nullish(),
  paid_at: z.iso.datetime({ offset: true }),
  shipping_cents: cents,
  subtotal_cents: cents,
  discount_cents: cents,
  items: z.array(z.object({ item_id: z.uuid(), quantity: z.number().int().positive(), unit_price_cents: cents })).min(1).max(200),
});

export function ga4Settings(env: NodeJS.ProcessEnv = process.env, feature: "purchase" | "funnel" = "purchase") {
  const id = env.GA4_MEASUREMENT_ID?.trim() ?? "";
  const key = env.GA4_API_SECRET?.trim();
  const pseudonymKey = env.GA4_CLIENT_ID_SECRET?.trim();
  const enabled = feature === "purchase" ? env.GA4_PURCHASE_ENABLED : env.GA4_FUNNEL_ENABLED;
  return enabled === "1" && /^G-[A-Z0-9]{4,20}$/.test(id) && key && pseudonymKey && pseudonymKey.length >= 32
    ? { id, key, pseudonymKey } : null;
}

export function ga4Identity(visitor: string, pseudonymKey: string) {
  const pseudonym = createHmac("sha256", pseudonymKey).update("ga4-client:" + visitor).digest();
  return {
    client_id: pseudonym.readUInt32BE(0) + "." + pseudonym.readUInt32BE(4),
    consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
  };
}

export function buildGa4Purchase(purchase: z.infer<typeof ga4Purchase>, pseudonymKey: string) {
  const gross = purchase.items.reduce((sum, line) => sum + line.quantity * line.unit_price_cents, 0);
  const value = Math.max(0, purchase.subtotal_cents - purchase.discount_cents);
  const ratio = gross ? value / gross : 0;
  return {
    ...ga4Identity(purchase.visitor, pseudonymKey),
    timestamp_micros: Date.parse(purchase.paid_at) * 1000,
    events: [{
      name: "purchase",
      params: {
        transaction_id: purchase.event_key ?? purchase.order_id, currency: "BRL", value: value / 100, shipping: purchase.shipping_cents / 100,
        items: purchase.items.map((line) => ({
          item_id: line.item_id, quantity: line.quantity, price: Math.round(line.unit_price_cents * ratio * 10_000) / 1_000_000,
        })),
      },
    }],
  };
}

export async function sendGa4Event(
  message: ReturnType<typeof ga4Identity> & { events: Array<{ name: string; params: object }>; timestamp_micros?: number },
  settings: NonNullable<ReturnType<typeof ga4Settings>>,
) {
  const endpoint = new URL("https://www.google-analytics.com/mp/collect");
  endpoint.searchParams.set("measurement_id", settings.id);
  endpoint.searchParams.set("api_secret", settings.key);
  try {
    const result = await fetch(endpoint, {
      method: "POST", body: JSON.stringify(message), headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000), cache: "no-store", redirect: "error",
    });
    return result.ok ? "sent" : "failed";
  } catch {
    return "retry";
  }
}
