import "server-only";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { consentMaxAgeSeconds, cookiePolicyVersion, visitorCookie, type ConsentChoice } from "@/lib/cookie-consent";
import { createAdminClient } from "@/lib/supabase/server";

export async function consentedVisitor(request: NextRequest, use: keyof ConsentChoice) {
  const visitor = z.uuid().safeParse(request.cookies.get(visitorCookie)?.value);
  if (!visitor.success) return null;
  const db = createAdminClient();
  const consent = await db?.from("cookie_consents").select("analytics,marketing,policy_version,created_at")
    .eq("visitor_id", visitor.data).order("id", { ascending: false }).limit(1).maybeSingle();
  const saved = consent?.data;
  return saved?.[use] && saved.policy_version === cookiePolicyVersion
    && Date.parse(saved.created_at) + consentMaxAgeSeconds * 1000 > Date.now() ? visitor.data : null;
}
