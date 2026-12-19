import { metric } from "@vercel/functions";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { storefrontEventValues } from "@/lib/analytics/funnel-catalog";
import { pixelSettings } from "@/lib/analytics/pixels";
import { consentedVisitor } from "@/lib/consent-server";
import { storefrontEvents, storefrontItems } from "@/lib/operations/storefront-events";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";

const input = z.object({ event: z.enum(storefrontEvents), items: storefrontItems }).strict();
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return new Response(null, { status: 403, headers });
  if (!pixelSettings()) return new Response(null, { status: 204, headers });
  const limited = await limitRequest(request, "marketing-pixel");
  if (limited) return limited;
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 422, headers });
  const visitor = await consentedVisitor(request, "marketing");
  if (!visitor) return new Response(null, { status: 204, headers });
  try {
    const values = await storefrontEventValues(body.data.items);
    if (!values || await consentedVisitor(request, "marketing") !== visitor) return new Response(null, { status: 204, headers });
    metric("marketing.pixel.authorized", 1, { event: body.data.event });
    return Response.json({ event: body.data.event, items: values.items, value: values.value }, { headers });
  } catch {
    metric("marketing.pixel.validation_error", 1, { event: body.data.event });
    return new Response(null, { status: 503, headers });
  }
}
