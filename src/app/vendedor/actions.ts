"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { invalidateProduct } from "@/lib/catalog/invalidate";
import { catalogImageSource } from "@/lib/catalog/image-origins";
import { maxImageBytes, normalizeCatalogImage } from "@/lib/catalog/normalize-image";
import { fieldErrors, sellerApplication, sellerProduct, type FormState } from "@/lib/marketplace/sellers";
import { slugify } from "@/lib/format";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const entries = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

export async function applyAsSeller(_state: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/vender");
  if (!user.emailVerified) return { error: "Confirme seu e-mail antes de cadastrar a loja." };
  const input = sellerApplication.safeParse(entries(form));
  if (!input.success) return { error: "Revise os campos destacados.", fields: fieldErrors(input.error) };
  const db = await createClient();
  if (!db) return { error: "Cadastro indisponível no momento." };
  const v = input.data;
  const { error } = await db.rpc("apply_as_seller", {
    p_store_name: v.storeName, p_slug: v.slug, p_document_type: v.documentType, p_document: v.document,
    p_legal_name: v.legalName, p_contact_email: v.contactEmail, p_phone: v.phone, p_city: v.city, p_state: v.state, p_about: v.about,
  });
  if (error?.code === "23505") {
    const field = error.message.includes("document") ? "document" : "slug";
    return { error: "Revise os campos destacados.", fields: { [field]: field === "slug" ? "Este endereço já está em uso." : "Documento já cadastrado em outra loja." } };
  }
  if (error) return { error: "Não foi possível enviar o cadastro. Tente de novo em instantes." };
  redirect("/vendedor");
}

async function attachImage(productId: string, sellerId: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > maxImageBytes) return "A imagem deve ter até 2 MB.";
  let image: Buffer;
  try {
    image = await normalizeCatalogImage(Buffer.from(await file.arrayBuffer()));
  } catch {
    return "Use uma imagem JPEG, PNG ou WebP.";
  }
  const db = createAdminClient();
  if (!db) return "Armazenamento indisponível.";
  const bucket = db.storage.from("produtos");
  const path = `vendedores/${sellerId}/${productId}/${randomUUID()}.webp`;
  const url = bucket.getPublicUrl(path).data.publicUrl;
  if (!catalogImageSource(url)) return "Armazenamento de imagens indisponível.";
  const uploaded = await bucket.upload(path, image, { contentType: "image/webp", cacheControl: "31536000" });
  if (uploaded.error) return "Não foi possível enviar a imagem.";
  // O id veio de seller_save_product, que só devolve produtos do próprio vendedor.
  const saved = await db.from("products").update({ image_url: url }).eq("id", productId).eq("seller_id", sellerId);
  if (saved.error) {
    await bucket.remove([path]);
    return "Não foi possível registrar a imagem.";
  }
  return null;
}

export async function saveSellerProduct(_state: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/vendedor");
  const input = sellerProduct.safeParse(entries(form));
  if (!input.success) return { error: "Revise os campos destacados.", fields: fieldErrors(input.error) };
  const db = await createClient();
  if (!db) return { error: "Indisponível no momento." };
  const { data: seller } = await db.rpc("my_seller").maybeSingle<{ id: string; status: string }>();
  if (seller?.status !== "aprovado") return { error: "Sua loja precisa estar aprovada para cadastrar produtos." };
  const v = input.data;
  const { data: id, error } = await db.rpc("seller_save_product", {
    p_id: v.id ?? null, p_slug: `${slugify(v.title).slice(0, 60)}-${randomUUID().slice(0, 6)}`, p_title: v.title,
    p_subtitle: v.subtitle, p_description: v.description, p_type: v.type, p_category: v.categorySlug,
    p_price_cents: v.price, p_compare_at_cents: v.compareAt, p_stock: v.type === "fisico" ? v.stock : null,
    p_image_url: null, p_highlights: v.highlights,
  });
  if (error?.code === "23503") return { error: "Revise os campos destacados.", fields: { categorySlug: "Categoria inválida." } };
  if (error || typeof id !== "string") return { error: "Não foi possível salvar o produto." };
  const imageError = await attachImage(id, seller.id, form.get("image"));
  invalidateProduct(id);
  if (imageError) return { error: `Produto salvo, mas a foto não foi enviada: ${imageError}` };
  redirect("/vendedor?enviado=1");
}

export async function archiveSellerProduct(form: FormData) {
  const id = String(form.get("id") ?? "");
  const db = await createClient();
  if (!db || !/^[0-9a-f-]{36}$/.test(id)) return;
  await db.rpc("seller_archive_product", { p_id: id });
  invalidateProduct(id);
  redirect("/vendedor");
}
