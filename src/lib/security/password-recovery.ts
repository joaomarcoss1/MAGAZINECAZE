import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export const recoveryCookie = "caze-password-recovery";
export const recoveryPath = "/redefinir-senha";
const lifetime = 10 * 60;

function signature(session: string, expires: number) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return createHmac("sha256", secret).update(["auth-recovery", session, expires].join(":")).digest("base64url");
}

async function sessionId(client: SupabaseClient, token?: string) {
  const { data } = await client.auth.getClaims(token);
  return data?.claims.session_id;
}

export async function allowPasswordRecovery(client: SupabaseClient, token: string, secure: boolean) {
  const session = await sessionId(client, token);
  if (!session) return false;
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  const sig = signature(session, expires);
  if (!sig) return false;
  (await cookies()).set(recoveryCookie, expires + "." + sig, {
    httpOnly: true, secure, sameSite: "strict", path: recoveryPath, maxAge: lifetime,
  });
  return true;
}

export async function canRecoverPassword(client: SupabaseClient) {
  const value = (await cookies()).get(recoveryCookie)?.value;
  const match = /^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(value ?? "");
  if (!match || Number(match[1]) <= Date.now() / 1000) return false;
  const session = await sessionId(client);
  const expected = session && signature(session, Number(match[1]));
  return Boolean(expected && timingSafeEqual(Buffer.from(expected), Buffer.from(match[2])));
}

export async function clearPasswordRecovery() {
  (await cookies()).set(recoveryCookie, "", { path: recoveryPath, maxAge: 0 });
}
