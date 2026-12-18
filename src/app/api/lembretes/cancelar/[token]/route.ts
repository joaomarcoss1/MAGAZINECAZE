import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { limitRequest } from "@/lib/security/limits";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = z.uuid().safeParse((await params).token);
  if (!token.success) return new Response(null, { status: 404, headers });
  const limited = await limitRequest(request, "unsubscribe", token.data);
  if (limited) return limited;
  const form = await request.formData().catch(() => null);
  const whatsapp = new URL(request.url).searchParams.get("canal") === "whatsapp";
  const oneClick = !whatsapp && form?.get("List-Unsubscribe") === "One-Click";
  if (!oneClick && form?.get("confirm") !== "yes") return new Response(null, { status: 400, headers });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503, headers });
  const field = whatsapp ? "whatsapp_enabled" : "email_enabled";
  const tokenField = whatsapp ? "whatsapp_token" : "email_token";
  const result = await db.from("cart_recovery_preferences")
    .update({ [field]: false, changed_at: new Date().toISOString() }).eq(tokenField, token.data).eq(field, true);
  if (result.error) return new Response(null, { status: 503, headers });
  return oneClick ? new Response(null, { status: 204, headers })
    : new Response(null, { status: 303, headers: { ...headers, Location: "/lembretes/cancelados" } });
}
