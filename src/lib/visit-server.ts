import "server-only";
import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { consentedVisitor } from "@/lib/consent-server";

export async function measuredVisit(request: NextRequest) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  const visitor = await consentedVisitor(request, "analytics");
  if (!visitor) return null;
  const slot = Math.floor(Date.now() / (30 * 60 * 1000));
  return { visitor, key: createHmac("sha256", secret).update("analytics-visit:" + slot + ":" + visitor).digest("hex") };
}

export async function measuredVisitKey(request: NextRequest) {
  return (await measuredVisit(request))?.key ?? null;
}
