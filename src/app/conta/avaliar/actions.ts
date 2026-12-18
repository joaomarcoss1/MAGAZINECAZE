"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { invalidateProduct } from "@/lib/catalog/invalidate";

const submission = z.object({
  product: z.uuid(),
  score: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(5).max(1500),
});

export async function submitReview(_previous: string, form: FormData) {
  const user = await getCurrentUser();
  if (!user) return "Entre na conta para avaliar.";
  const data = submission.safeParse(Object.fromEntries(form));
  if (!data.success) return "Revise a nota e o comentário.";
  const result = await createAdminClient()?.rpc("submit_product_review", {
    p_user: user.id, p_product: data.data.product, p_score: data.data.score, p_body: data.data.body,
  });
  if (!result || result.error) return "Não foi possível enviar a avaliação.";
  if (!result.data) return "O envio exige uma compra paga e uma avaliação por produto.";
  revalidatePath("/conta/avaliar/" + data.data.product);
  return "Avaliação enviada para moderação.";
}

const moderation = z.object({
  id: z.uuid(),
  product: z.uuid(),
  status: z.enum(["pending", "approved", "rejected"]),
  reply: z.string().trim().max(1500),
});

export async function moderateReview(_previous: string, form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return "Acesso negado.";
  const input = moderation.safeParse(Object.fromEntries(form));
  if (!input.success) return "Revise a situação e a resposta.";
  const db = createAdminClient();
  if (!db) return "Banco indisponível.";
  const { id, product, status, reply } = input.data;
  const updated = await db.from("product_reviews").update({ status, reply: reply || null })
    .eq("id", id).eq("product_id", product).select("id,products(slug)").maybeSingle();
  if (updated.error || !updated.data) return "Não foi possível salvar a moderação.";
  const slug = (updated.data.products as { slug?: string } | null)?.slug;
  invalidateProduct(product, ...(slug ? [slug] : []));
  if (slug) revalidatePath("/produto/" + slug);
  revalidatePath("/admin/avaliacoes/" + product);
  return "Moderação salva.";
}
