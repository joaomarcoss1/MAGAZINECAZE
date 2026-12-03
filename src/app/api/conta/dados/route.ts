import { getCurrentUser } from "@/lib/auth";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const limited = await limitRequest(request, "privacy");
  if (limited) return limited;

  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const { data, error } = await db.rpc("export_privacy_data", { p_user: user.id });
  if (error || !data?.profile) return new Response(null, { status: 503 });
  return Response.json(data, { headers: {
    "Content-Disposition": 'attachment; filename="meus-dados-magazine-caze.json"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
