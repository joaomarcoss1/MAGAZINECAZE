import type { NextRequest } from "next/server";
import { measuredVisitKey } from "@/lib/visit-server";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "analytics-visit");
  if (limited) return limited;
  const key = await measuredVisitKey(request);
  if (!key) return new Response(null, { status: 204 });
  const db = createAdminClient();
  const registered = await db?.rpc("register_storefront_visit", { p_key: key });
  return new Response(null, { status: registered?.error || !registered ? 503 : 204, headers: { "Cache-Control": "private, no-store" } });
}
