import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { emailLink } from "@/lib/security/email-link";
import { limitRequest } from "@/lib/security/limits";
import { allowPasswordRecovery, recoveryPath } from "@/lib/security/password-recovery";

export async function POST(request: Request) {
  const origin = authenticationOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const limited = await limitRequest(request, "login");
  if (limited) return limited;
  const form = await request.formData().catch(() => null);
  const parsed = emailLink.safeParse(form && Object.fromEntries(form));
  const supabase = await createClient();
  let next = "/entrar?erro=link";
  if (parsed.success && supabase) {
    const result = await supabase.auth.verifyOtp(parsed.data);
    const session = result.data.session;
    if (!result.error && session) {
      if (parsed.data.type === "recovery") {
        if (await allowPasswordRecovery(supabase, session.access_token, origin.protocol === "https:")) next = recoveryPath;
      } else {
        next = "/conta";
      }
    }
  }
  const response = NextResponse.redirect(new URL(next, origin), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
