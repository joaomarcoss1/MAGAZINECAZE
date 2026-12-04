"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

const position = z.string().regex(/^\d{1,4}$/).transform(Number);
const moduleSchema = z.object({ title: z.string().trim().min(1).max(160), position });
const lessonSchema = moduleSchema.extend({
  module_id: z.uuid(),
  body: z.string().trim().max(20000),
  video_id: z.uuid().or(z.literal("")).transform((value) => value || null),
}).refine((data) => Boolean(data.body || data.video_id));

export async function saveCourseContent(productId: string, category: "module" | "lesson", id: string | null, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "catalogo") || !z.uuid().safeParse(productId).success || (id && !z.uuid().safeParse(id).success)) {
    return { message: "Acesso negado." };
  }

  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };
  const fields = Object.fromEntries(form);
  if (category === "module") {
    const parsed = moduleSchema.safeParse(fields);
    if (!parsed.success) return { message: "Confira o nome e a posição do módulo." };
    const product = await db.from("products").select("type").eq("id", productId).in("type", ["curso", "preparatorio"]).maybeSingle();
    if (product.error || !product.data) return { message: "Curso indisponível." };
    const result = id
      ? await db.from("course_modules").update(parsed.data).eq("id", id).eq("product_id", productId).select("id").single()
      : await db.from("course_modules").insert({ ...parsed.data, product_id: productId, product_type: product.data.type });
    if (result.error) return { message: "Não foi possível salvar o módulo." };
  } else {
    const parsed = lessonSchema.safeParse(fields);
    if (!parsed.success) return { message: "Confira a posição, o texto e o ID do vídeo." };
    const parent = await db.from("course_modules").select("id").eq("id", parsed.data.module_id).eq("product_id", productId).maybeSingle();
    if (parent.error || !parent.data) return { message: "Módulo indisponível." };
    const row = { ...parsed.data, published: form.get("published") === "on" };
    const result = id
      ? await db.from("course_lessons").update(row).eq("id", id).eq("module_id", row.module_id).select("id").single()
      : await db.from("course_lessons").insert(row);
    if (result.error) return { message: "Não foi possível salvar a aula." };
  }

  revalidatePath("/admin/cursos/" + productId);
  return { message: category === "module" ? "Módulo salvo." : "Aula salva." };
}

export async function saveCertificateSettings(productId: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "catalogo") || !z.uuid().safeParse(productId).success) return { message: "Acesso negado." };
  const parsed = z.object({
    issuer: z.string().trim().min(2).max(140),
    workload_hours: z.coerce.number().int().min(1).max(2000),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: "Confira o nome do emissor e a carga horária." };

  const db = createAdminClient(staff.id);
  const product = await db?.from("products").select("id").eq("id", productId).in("type", ["curso", "preparatorio"]).maybeSingle();
  if (!db || product?.error || !product?.data) return { message: "Curso indisponível." };
  const result = await db.from("course_certificate_settings").upsert({ product_id: productId, ...parsed.data });
  if (result.error) return { message: "Não foi possível salvar a configuração." };
  revalidatePath("/admin/cursos/" + productId);
  return { message: "Configuração do certificado salva." };
}
