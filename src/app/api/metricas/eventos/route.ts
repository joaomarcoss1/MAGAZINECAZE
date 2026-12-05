import { after, type NextRequest } from "next/server";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { storefrontEventValues } from "@/lib/analytics/funnel-catalog";
import { ga4Identity, ga4Settings, sendGa4Event } from "@/lib/analytics/ga4";
import { consentedVisitor } from "@/lib/consent-server";
import { storefrontEvents, storefrontItems } from "@/lib/operations/storefront-events";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";
import { measuredVisit } from "@/lib/visit-server";

const body = z.object({ event: z.enum(storefrontEvents), items: z.unknown().optional() }).strict();

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "analytics-visit");
  if (limited) return limited;
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 422 });
  const visit = await measuredVisit(request);
  if (!visit) return new Response(null, { status: 204 });
  const { event, items } = input.data;
  const started = performance.now();
  const result = await createAdminClient()?.rpc("record_storefront_event", { p_visit: visit.key, p_event: event });
  const ok = !result?.error && Boolean(result);
  metric("storefront.funnel_ms", performance.now() - started, { event, outcome: ok ? "recorded" : "error" });
  const settings = ga4Settings(process.env, "funnel");
  const lines = settings && storefrontItems.safeParse(items);
  if (ok && settings && lines?.success) {
    after(async () => {
      try {
        const params = await storefrontEventValues(lines.data);
        if (!params || await consentedVisitor(request, "analytics") !== visit.visitor) return;
        const outbound = await sendGa4Event({
          ...ga4Identity(visit.visitor, settings.pseudonymKey), events: [{ name: event, params }],
        }, settings);
        metric("analytics.ga4.funnel", 1, { event, outcome: outbound === "sent" ? "sent" : "error" });
      } catch {
        metric("analytics.ga4.funnel", 1, { event, outcome: "error" });
      }
    });
  }
  return new Response(null, { status: ok ? 204 : 503, headers: { "Cache-Control": "private, no-store" } });
}
