import { createHmac } from "node:crypto";
import { z } from "zod";
import { ga4Purchase } from "./ga4";

const fbp = z.string().max(80).regex(/^fb\.\d{1,2}\.\d{13}\.\d+$/);
const fbc = z.string().max(256).regex(/^fb\.\d{1,2}\.\d{13}\.[\w-]+$/);
const agent = z.string().trim().min(1).max(512).regex(/^[ -~]+$/);
const sourceUrl = z.url({ protocol: /^https$/ });
const metaAcknowledgement = z.object({ events_received: z.literal(1) });

export const metaPurchase = ga4Purchase.extend({
  user_agent: agent, fbp: fbp.nullable(), fbc: fbc.nullable(),
});

export type MetaBrowser = { visitor: string; userAgent: string; fbp?: string; fbc?: string };

export function metaBrowser(visitor: string, userAgent?: string | null, browserId?: string, clickId?: string): MetaBrowser | undefined {
  const parsed = agent.safeParse(userAgent);
  if (parsed.success) {
    return { visitor, userAgent: parsed.data, fbp: fbp.safeParse(browserId).data, fbc: fbc.safeParse(clickId).data };
  }
}

export function metaSettings(env: NodeJS.ProcessEnv = process.env) {
  const id = env.META_PIXEL_ID?.trim() ?? "";
  const token = env.META_CONVERSIONS_TOKEN?.trim();
  const pseudonymKey = env.META_EXTERNAL_ID_SECRET?.trim();
  const origin = sourceUrl.safeParse(env.NEXT_PUBLIC_SITE_URL);
  if (env.META_CONVERSIONS_ENABLED !== "1" || !/^\d{5,30}$/.test(id) || !token || !pseudonymKey || pseudonymKey.length < 32 || !origin.success) return null;
  const checkoutUrl = new URL("/checkout", origin.data);
  checkoutUrl.username = checkoutUrl.password = "";
  return { id, token, pseudonymKey, checkoutUrl: checkoutUrl.href, testCode: env.META_TEST_EVENT_CODE?.trim() };
}

type Settings = NonNullable<ReturnType<typeof metaSettings>>;

export function buildMetaPurchase(purchase: z.infer<typeof metaPurchase>, settings: Settings) {
  const externalId = createHmac("sha256", settings.pseudonymKey).update("meta-external:" + purchase.visitor).digest("hex");
  const value = (Math.max(0, purchase.subtotal_cents - purchase.discount_cents) + purchase.shipping_cents) / 100;
  return {
    data: [{
      event_name: "Purchase",
      event_id: purchase.event_key ?? purchase.order_id,
      event_time: Math.floor(Date.parse(purchase.paid_at) / 1000),
      action_source: "website",
      event_source_url: settings.checkoutUrl,
      user_data: {
        external_id: [externalId],
        client_user_agent: purchase.user_agent,
        ...(purchase.fbp && { fbp: purchase.fbp }),
        ...(purchase.fbc && { fbc: purchase.fbc }),
      },
      custom_data: {
        currency: "BRL", value, content_type: "product",
        contents: purchase.items.map((line) => ({ id: line.item_id, quantity: line.quantity })),
      },
    }],
    ...(settings.testCode && { test_event_code: settings.testCode }),
  };
}

export async function sendMetaPurchase(message: ReturnType<typeof buildMetaPurchase>, settings: Settings) {
  const endpoint = new URL("https://graph.facebook.com/v25.0/" + settings.id + "/events");
  try {
    const result = await fetch(endpoint, {
      method: "POST", body: JSON.stringify(message),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + settings.token },
      signal: AbortSignal.timeout(4000), redirect: "error", cache: "no-store",
    });
    if (result.ok && metaAcknowledgement.safeParse(await result.json()).success) return "sent";
  } catch {
    // Delivery may have succeeded. The same purchase is not dispatched again.
  }
  return "failed";
}
