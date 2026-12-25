import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type MySeller = { id: string; slug: string; store_name: string; status: "pendente" | "aprovado" | "recusado" | "suspenso"; review_note: string | null };
export type MyProduct = {
  id: string; slug: string; title: string; subtitle: string; description: string; type: string; category_slug: string;
  price_cents: number; compare_at_cents: number | null; stock: number | null; image_url: string | null; highlights: string[];
  status: string; review_status: "pendente" | "aprovado" | "recusado"; review_note: string | null; created_at: string;
};

export async function requireSeller(next: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  const db = await createClient();
  if (!db) redirect("/vender");
  const { data: seller } = await db.rpc("my_seller").maybeSingle<MySeller>();
  if (!seller) redirect("/vender");
  return { db, seller };
}
