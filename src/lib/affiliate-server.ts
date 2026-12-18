import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { affiliateCode, affiliateCookie, affiliateMaxAge } from "@/lib/affiliate";
import { consentMaxAgeSeconds, cookiePolicyVersion, visitorCookie } from "@/lib/cookie-consent";
import { createAdminClient } from "@/lib/supabase/server";

function signature(visitor: string, value: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key && createHmac("sha256", key).update("affiliate:" + visitor + ":" + value).digest("base64url");
}

export async function marketingVisitor(request: NextRequest) {
  const id = z.uuid().safeParse(request.cookies.get(visitorCookie)?.value);
  if (!id.success) return null;
  const db = createAdminClient();
  const consent = await db?.from("cookie_consents").select("marketing,policy_version,created_at")
    .eq("visitor_id", id.data).order("id", { ascending: false }).limit(1).maybeSingle();
  const saved = consent?.data;
  return saved?.marketing && saved.policy_version === cookiePolicyVersion
    && Date.parse(saved.created_at) + consentMaxAgeSeconds * 1000 > Date.now() ? id.data : null;
}

export function signAffiliateCookie(visitor: string, code: string) {
  const expires = Math.floor(Date.now() / 1000) + affiliateMaxAge;
  const value = code + "." + expires;
  const token = signature(visitor, value);
  return token ? value + "." + token : null;
}

export async function checkoutAffiliate(request: NextRequest) {
  const parts = request.cookies.get(affiliateCookie)?.value.split(".");
  if (parts?.length !== 3 || !/^\d{10}$/.test(parts[1]) || Number(parts[1]) <= Date.now() / 1000
    || !/^[A-Za-z0-9_-]{43}$/.test(parts[2])) return null;
  const code = affiliateCode.safeParse(parts[0]);
  if (!code.success || code.data !== parts[0]) return null;
  const visitor = await marketingVisitor(request);
  const expected = visitor && signature(visitor, parts[0] + "." + parts[1]);
  return expected && timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2])) ? code.data : null;
}
