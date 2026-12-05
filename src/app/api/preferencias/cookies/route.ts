import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { consentMaxAgeSeconds, cookiePolicyVersion, visitorCookie } from "@/lib/cookie-consent";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

import { campaignCookie } from "@/lib/campaign";
import { affiliateCookie } from "@/lib/affiliate";

const consentChoice = z.object({ analytics: z.boolean(), marketing: z.boolean() }).strict();

export async function POST(request: NextRequest) {
  const origin = z.url({ protocol: /^https?$/ }).safeParse(request.headers.get("origin"));
  const source = origin.success ? new URL(origin.data) : null;
  if (!source || source.host !== request.headers.get("host")) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403 });
  }
  if (isDemoMode) return NextResponse.json({ ok: true });
  const limited = await limitRequest(request, "consent");
  if (limited) return limited;
  const parsed = consentChoice.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Preferências inválidas." }, { status: 422 });

  const current = z.uuid().safeParse(request.cookies.get(visitorCookie)?.value);
  const visitor = current.success ? current.data : randomUUID();
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Registro indisponível." }, { status: 503 });
  try {
    const user = await getCurrentUser();
    const result = await db.from("cookie_consents").insert({
      visitor_id: visitor, user_id: user?.id ?? null, policy_version: cookiePolicyVersion, ...parsed.data,
    });
    if (result.error) throw result.error;
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(visitorCookie, visitor, {
      httpOnly: true, sameSite: "lax", secure: source.protocol === "https:", path: "/", maxAge: consentMaxAgeSeconds,
    });
    if (!parsed.data.marketing) {
      response.cookies.set(affiliateCookie, "", { path: "/", maxAge: 0 });
      response.cookies.set(campaignCookie, "", { path: "/", maxAge: 0 });
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Registro indisponível." }, { status: 503 });
  }
}
