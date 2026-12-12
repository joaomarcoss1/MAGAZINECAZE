import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/security/return-path";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { store } from "@/lib/config";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const origin = authenticationOrigin(request);
  if (!origin || process.env.AUTH_GOOGLE_ENABLED !== "1") return new Response(null, { status: 403, headers });
  const limited = await limitRequest(request, "login");
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const next = safeReturnPath(body?.next);
  const callback = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL ? store.url : origin);
  callback.searchParams.set("next", next);
  const supabase = await createClient();
  const result = await supabase?.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
  });
  if (!result?.data.url) return new Response(null, { status: 503, headers });
  return Response.json({ url: result.data.url }, { headers });
}
