import { NextResponse, type NextRequest } from "next/server";
import { marketingVisitor } from "@/lib/affiliate-server";
import { campaign, campaignCookie, campaignMaxAge } from "@/lib/campaign";
import { signCampaignCookie } from "@/lib/campaign-server";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";

export async function POST(request: NextRequest) {
  const origin = authenticationOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "consent");
  if (limited) return limited;

  const tags = campaign.safeParse(await request.json().catch(() => null));
  if (!tags.success) return new Response(null, { status: 422 });
  const visitor = await marketingVisitor(request);
  if (!visitor) return new Response(null, { status: 403 });
  const token = signCampaignCookie(visitor, tags.data);
  if (!token) return new Response(null, { status: 503 });

  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(campaignCookie, token, {
    path: "/", secure: origin.protocol === "https:", sameSite: "lax", httpOnly: true, maxAge: campaignMaxAge,
  });
  return response;
}
