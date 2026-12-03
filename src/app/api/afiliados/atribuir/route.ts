import { NextResponse, type NextRequest } from "next/server";
import { affiliateCode, affiliateCookie, affiliateMaxAge } from "@/lib/affiliate";
import { marketingVisitor, signAffiliateCookie } from "@/lib/affiliate-server";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const origin = authenticationOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "consent");
  if (limited) return limited;
  const body = await request.json().catch(() => null);
  const code = affiliateCode.safeParse(body?.code);
  if (!code.success) return new Response(null, { status: 422 });
  const visitor = await marketingVisitor(request);
  if (!visitor) return new Response(null, { status: 403 });

  const db = createAdminClient();
  const affiliate = await db?.from("affiliates").select("code").eq("code", code.data).eq("active", true).maybeSingle();
  if (!affiliate?.data) return new Response(null, { status: 404 });
  const token = signAffiliateCookie(visitor, code.data);
  if (!token) return new Response(null, { status: 503 });
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(affiliateCookie, token, {
    path: "/", secure: origin.protocol === "https:", sameSite: "lax", httpOnly: true, maxAge: affiliateMaxAge,
  });
  return response;
}
