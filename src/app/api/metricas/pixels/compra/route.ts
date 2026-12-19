import { metric } from "@vercel/functions";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { browserPurchase, pixelSettings } from "@/lib/analytics/pixels";
import { cookiePolicyVersion } from "@/lib/cookie-consent";
import { consentedVisitor } from "@/lib/consent-server";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

const input = z.object({ order: z.uuid() }).strict();
const headers = { "Cache-Control": "private, no-store" };
const batch = z.array(browserPurchase).max(2);

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return new Response(null, { status: 403, headers });
  const pixels = pixelSettings();
  if (!pixels) return new Response(null, { status: 204, headers });
  const limited = await limitRequest(request, "marketing-pixel");
  if (limited) return limited;
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 422, headers });
  const visitor = await consentedVisitor(request, "marketing");
  if (!visitor) return new Response(null, { status: 204, headers });
  const purchase = await createAdminClient()?.rpc("claim_browser_purchases", {
    p_order: body.data.order, p_visitor: visitor, p_policy: cookiePolicyVersion,
    p_meta: Boolean(pixels.meta), p_tiktok: Boolean(pixels.tiktok),
  });
  const data = batch.safeParse(purchase?.data);
  if (purchase?.error || !data.success) return new Response(null, { status: 503, headers });
  if (!data.data.length) return new Response(null, { status: 204, headers });
  metric("marketing.pixel.authorized", data.data.length, { event: "purchase" });
  return Response.json(data.data.map((event) => ({
    ...event, event: "purchase", value: event.value / 100,
    items: event.items.map((item) => ({ ...item, price: item.price / 100 })),
  })), { headers });
}
