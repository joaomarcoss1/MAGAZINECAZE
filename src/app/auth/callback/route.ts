import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

import { safeReturnPath } from "@/lib/security/return-path";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeReturnPath(url.searchParams.get("next"));
  const supabase = code ? await createClient() : null;
  const result = code && supabase ? await supabase.auth.exchangeCodeForSession(code) : null;
  if (result && !result.error) return NextResponse.redirect(new URL(next, url.origin));
  const login = new URL("/entrar", url.origin);
  login.searchParams.set("next", next);
  login.searchParams.set("erro", "login");
  return NextResponse.redirect(login);
}
