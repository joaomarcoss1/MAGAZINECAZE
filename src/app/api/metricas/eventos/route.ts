import type { NextRequest } from "next/server";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { storefrontEvents } from "@/lib/operations/storefront-events";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";
import { measuredVisitKey } from "@/lib/visit-server";

const body = z.object({ event: z.enum(storefrontEvents) }).strict();

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "analytics-visit");
  if (limited) return limited;
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 422 });
  const key = await measuredVisitKey(request);
  if (!key) return new Response(null, { status: 204 });
  const started = performance.now();
  const result = await createAdminClient()?.rpc("record_storefront_event", { p_visit: key, p_event: input.data.event });
  const ok = !result?.error && Boolean(result);
  metric("storefront.funnel_ms", performance.now() - started, { event: input.data.event, outcome: ok ? "recorded" : "error" });
  return new Response(null, { status: ok ? 204 : 503, headers: { "Cache-Control": "private, no-store" } });
}
