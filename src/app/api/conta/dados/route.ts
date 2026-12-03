import { getCurrentUser } from "@/lib/auth";
import { limitRequest } from "@/lib/security/limits";
import { savedAddressColumns } from "@/lib/account/addresses";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const limited = await limitRequest(request, "privacy");
  if (limited) return limited;

  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const session = await createClient();
  const [{ data, error }, addresses, wishlist, reviews, reminder] = await Promise.all([
    db.rpc("export_privacy_data", { p_user: user.id }),
    session?.from("customer_addresses").select(savedAddressColumns).order("created_at", { ascending: false }),
    db.rpc("customer_wishlist_for_export", { p_user: user.id }),
    db.from("product_reviews").select("product_id,score,body,status,reply,created_at").eq("user_id", user.id),
    db.from("cart_recovery_preferences").select("email,email_enabled,email_consented_at,whatsapp_enabled,whatsapp_phone,whatsapp_consented_at,changed_at").eq("user_id", user.id).maybeSingle(),
  ]);
  if (error || !data?.profile || !addresses || addresses.error || wishlist.error || reviews.error || reminder.error) return new Response(null, { status: 503 });
  return Response.json({ ...data, saved_addresses: addresses.data, wishlist: wishlist.data, product_reviews: reviews.data, cart_reminder: reminder.data }, { headers: {
    "Content-Disposition": 'attachment; filename="meus-dados-magazine-caze.json"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
