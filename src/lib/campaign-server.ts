import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { campaign, campaignCookie, campaignMaxAge, type Campaign } from "@/lib/campaign";
import { marketingVisitor } from "@/lib/affiliate-server";

function signature(visitor: string, value: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createHmac("sha256", key).update("campaign:" + visitor + ":" + value).digest("base64url") : null;
}

export function signCampaignCookie(visitor: string, tags: Campaign) {
  const value = Buffer.from(JSON.stringify(tags)).toString("base64url") + "." + (Math.floor(Date.now() / 1000) + campaignMaxAge);
  const mac = signature(visitor, value);
  return mac ? value + "." + mac : null;
}

export async function checkoutCampaign(request: NextRequest): Promise<Campaign | null> {
  const token = request.cookies.get(campaignCookie)?.value;
  const parts = token?.match(/^([A-Za-z0-9_-]{1,256})\.(\d{10})\.([A-Za-z0-9_-]{43})$/);
  if (!parts || Number(parts[2]) <= Date.now() / 1000) return null;
  const visitor = await marketingVisitor(request);
  const expected = visitor && signature(visitor, parts[1] + "." + parts[2]);
  if (!expected || !timingSafeEqual(Buffer.from(expected), Buffer.from(parts[3]))) return null;
  try {
    const parsed = campaign.safeParse(JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
