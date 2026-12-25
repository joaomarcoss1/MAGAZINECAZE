"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { invalidateProduct } from "@/lib/catalog/invalidate";
import { createClient } from "@/lib/supabase/server";
import { sendSellerReviewEmail } from "@/lib/marketplace/seller-email";

const note = z.string().trim().max(500).default("");

export async function reviewSeller(form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return;
  const input = z.object({ id: z.guid(), decision: z.enum(["aprovado", "recusado", "suspenso"]), note,
    email: z.string().email(), store: z.string().max(60) }).safeParse(Object.fromEntries(form));
  if (!input.success) return;
  // Recusar ou suspender exige motivo: o vendedor vê o texto no painel.
  if (input.data.decision !== "aprovado" && !input.data.note) return;
  const db = await createClient();
  const result = await db?.rpc("admin_review_seller", { p_id: input.data.id, p_decision: input.data.decision, p_note: input.data.note });
  if (result && !result.error) {
    await sendSellerReviewEmail({ to: input.data.email, storeName: input.data.store, decision: input.data.decision,
      note: input.data.note || undefined, sellerId: input.data.id });
  }
  revalidatePath("/admin/vendedores");
}

export async function reviewSellerProduct(form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return;
  const input = z.object({ id: z.guid(), slug: z.string().max(120), decision: z.enum(["aprovado", "recusado"]), note }).safeParse(Object.fromEntries(form));
  if (!input.success || (input.data.decision === "recusado" && !input.data.note)) return;
  const db = await createClient();
  const result = await db?.rpc("admin_review_seller_product", { p_id: input.data.id, p_decision: input.data.decision, p_note: input.data.note });
  if (result && !result.error) invalidateProduct(input.data.id, input.data.slug);
  revalidatePath("/admin/vendedores");
}
