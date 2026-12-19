import { z } from "zod";
import { storefrontEvents } from "../operations/storefront-events";

export const pixelFramePath = "/integracoes/pixels";

function secureOrigin(value?: string) {
  try {
    const parsed = new URL(value ?? "");
    if (parsed.protocol === "https:" && !parsed.port && !parsed.username && !parsed.password
      && parsed.pathname === "/" && !parsed.search && !parsed.hash) return parsed;
  } catch {
    return null;
  }
  return null;
}

export function pixelOrigins(shopUrl?: string, frameUrl?: string) {
  const shop = secureOrigin(shopUrl);
  const frame = secureOrigin(frameUrl);
  return shop && frame && shop.hostname !== frame.hostname
    ? { shop: shop.origin, frame: frame.origin, frameHost: frame.host } : null;
}

export function pixelSettings(env: NodeJS.ProcessEnv = process.env) {
  const origins = pixelOrigins(env.NEXT_PUBLIC_SITE_URL, env.NEXT_PUBLIC_MARKETING_FRAME_ORIGIN);
  if (!origins) return null;
  const meta = env.META_BROWSER_PIXEL_ENABLED === "1" && /^\d{5,30}$/.test(env.META_PIXEL_ID ?? "")
    ? env.META_PIXEL_ID : undefined;
  const tiktok = env.TIKTOK_BROWSER_PIXEL_ENABLED === "1" && /^[A-Z0-9]{8,32}$/.test(env.TIKTOK_PIXEL_ID ?? "")
    ? env.TIKTOK_PIXEL_ID : undefined;
  return meta || tiktok ? { ...origins, meta, tiktok } : null;
}

const browserEvent = z.object({
  event: z.enum(storefrontEvents),
  value: z.number().nonnegative(),
  items: z.array(z.object({ item_id: z.uuid(), quantity: z.number().int().positive(), price: z.number().nonnegative() }).strict()).min(1).max(30),
}).strict();

export const browserPurchase = browserEvent.omit({ event: true }).extend({
  provider: z.enum(["meta", "tiktok"]), event_id: z.uuid(),
});
export const marketingEvent = z.union([browserEvent, browserPurchase.extend({ event: z.literal("purchase") })]);
export type MarketingEvent = z.infer<typeof marketingEvent>;
