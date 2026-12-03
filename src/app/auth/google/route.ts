import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/security/return-path";
import { limitRequest } from "@/lib/security/limits";
import { store } from "@/lib/config";

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin || process.env.AUTH_GOOGLE_ENABLED !== "1") return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "login");
  if (limited) return limited;

  const form = await request.formData().catch(() => null);
  const next = safeReturnPath(form?.get("next"));
  const callback = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL ? store.url : url.origin);
  callback.searchParams.set("next", next);
  const supabase = await createClient();
  const result = await supabase?.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
  });
  if (result?.data.url) return NextResponse.redirect(result.data.url, 303);
  const login = new URL("/entrar", url.origin);
  login.searchParams.set("next", next);
  login.searchParams.set("erro", "login");
  return NextResponse.redirect(login, 303);
}
