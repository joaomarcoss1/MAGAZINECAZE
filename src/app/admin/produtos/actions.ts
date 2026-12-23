"use server";
import { invalidateProduct } from "@/lib/catalog/invalidate";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { presentationVideoId, productFaq } from "@/lib/catalog/product-content";
import { productToRow } from "@/lib/catalog/repository";
import { createAdminClient } from "@/lib/supabase/server";
import { catalogImageSource } from "@/lib/catalog/image-origins";
import { merchantGtin } from "@/lib/catalog/merchant-format";
import { slugify } from "@/lib/format";

const toCents = (v: string) => Math.round(Number(v.replace(/\./g, "").replace(",", ".")) * 100);

const dateField = z.string().refine((value) => value === "" || (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && z.iso.datetime({ local: true, precision: -1 }).safeParse(value).success));

const packageField = z.string().regex(/^(?:[1-9]\d{0,5})?$/).optional();

const schema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3),
  subtitle: z.string().trim().min(3),
  description: z.string().trim().min(10),
  type: z.enum(["curso", "preparatorio", "ebook", "sistema", "fisico"]),
  categorySlug: z.string().min(1),
  price: z.string().min(1),
  compareAt: z.string().optional(),
  badge: z.string().optional(),
  coverTheme: z.enum(["atlantico", "sol", "caja", "mandacaru", "coral", "noite"]),
  coverIcon: z.string().min(1),
  imageUrl: z.url({ protocol: /^https?$/ }).or(z.literal("")).optional(),
  highlights: z.string().optional(),
  specs: z.string().optional(),
  stock: z.string().optional(),
  accessDays: z.string().trim().regex(/^(?:[1-9]\d{0,3})?$/).refine((value) => Number(value) <= 3650).optional(),
  renewalPercent: z.string().trim().regex(/^(?:[1-9]\d?)?$/).refine((value) => Number(value) <= 90).optional(),
  licenseDeviceLimit: z.string().trim().regex(/^(?:[1-9]\d?)?$/).refine((value) => Number(value) <= 50).optional(),
  weightGrams: packageField,
  widthMm: packageField,
  heightMm: packageField,
  lengthMm: packageField,
  presentationVideo: z.string().trim().max(2048).optional(),
  faq: z.string().max(14500).optional(),
  affiliateCommission: z.string().trim().regex(/^(?:\d{1,3}(?:[.,]\d{1,2})?)?$/).refine((value) => Number(value.replace(",", ".")) <= 100).optional(),
  deliveryPath: z.string().optional(),
  externalUrl: z.string().url().or(z.literal("")).optional(),
  externalStore: z.enum(["amazon", "mercadolivre", "shopee", "magalu", "kabum", ""]).optional(),
  featured: z.string().optional(),
  status: z.enum(["draft", "active", "archived"]),
  publishAt: dateField,
  promoPrice: z.string(),
  promoStarts: dateField,
  promoEnds: dateField,
  sku: z.string().trim().max(80),
  seoTitle: z.string().trim().max(120),
  seoDescription: z.string().trim().max(320),
  merchantFeed: z.literal("on").optional(),
  merchantBrand: z.string().trim().max(70).optional(),
  merchantCondition: z.enum(["new", "used", "refurbished"]).optional(),
  merchantGtin: z.string().trim().max(14).optional(),
});

export type SaveState = { error?: string };

export async function saveProduct(_prev: SaveState, form: FormData): Promise<SaveState> {
  const user = await getCurrentUser();
  const db = createAdminClient(canAccessArea(user, "catalogo") ? user.id : undefined);
  if (!db) return { error: "Modo demonstração: configure o Supabase para editar produtos." };
  if (!canAccessArea(user, "catalogo")) return { error: "Acesso negado." };

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Revise os campos obrigatórios." };
  const f = parsed.data;
  if (f.type !== "fisico" && f.renewalPercent && !f.accessDays) {
    return { error: "Defina a validade do acesso para oferecer desconto na renovação." };
  }
  const merchantEnabled = f.type === "fisico" && f.merchantFeed === "on";
  if (merchantEnabled && (!f.merchantBrand || !f.merchantCondition || !f.imageUrl || !/^\d+$/.test(f.stock ?? ""))) {
    return { error: "Informe marca, condição, imagem e estoque para incluir o produto nos feeds." };
  }
  if (f.merchantGtin && !merchantGtin(f.merchantGtin)) return { error: "Informe um GTIN válido." };
  if (f.imageUrl && !catalogImageSource(f.imageUrl)) return { error: "Use uma imagem de origem autorizada ou envie o arquivo pela galeria." };
  const video = f.presentationVideo ? presentationVideoId(f.presentationVideo) : null;
  if (f.presentationVideo && !video) return { error: "Informe um link HTTPS do YouTube ou o ID de um vídeo." };
  const faq = productFaq(f.faq ?? "");
  if (!faq.success) return { error: "Informe até 12 perguntas diferentes. Use Pergunta | Resposta, com uma por linha." };
  const priceCents = toCents(f.price);
  if (!Number.isFinite(priceCents) || priceCents < 0 || (priceCents === 0 && !f.externalUrl)) return { error: "Preço inválido." };
  const compare = f.compareAt ? toCents(f.compareAt) : null;

  const promo = f.promoPrice.trim() ? toCents(f.promoPrice) : null;
  if (promo !== null || f.promoStarts || f.promoEnds) {
    if (promo === null || !Number.isSafeInteger(promo) || promo < 1 || promo >= priceCents || !f.promoStarts || !f.promoEnds || f.promoEnds <= f.promoStarts) {
      return { error: "Informe um preço promocional menor que o normal e datas válidas de início e fim." };
    }
  }
  const row = { ...productToRow({
    slug: slugify(f.title),
    title: f.title,
    subtitle: f.subtitle,
    description: f.description,
    type: f.type,
    categorySlug: f.categorySlug,
    priceCents,
    compareAtCents: compare && compare > priceCents ? compare : null,
    rating: 0,
    reviewsCount: 0,
    soldCount: 0,
    badge: f.badge || null,
    coverTheme: f.coverTheme,
    coverIcon: f.coverIcon,
    imageUrl: f.imageUrl || null,
    highlights: (f.highlights ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
    specs: Object.fromEntries(
      (f.specs ?? "")
        .split("\n")
        .map((l) => l.split(":").map((s) => s.trim()))
        .filter(([k, v]) => k && v),
    ),
    stock: f.type === "fisico" && f.stock ? Math.max(0, Number(f.stock)) : null,
    featured: f.featured === "on",
    active: f.status === "active",
    deliveryPath: f.deliveryPath || null,
    externalUrl: f.externalUrl || null,
    externalStore: f.externalUrl && f.externalStore ? f.externalStore : null,
  }),
    ...(f.presentationVideo !== undefined && { presentation_video_id: video }),
    ...(f.faq !== undefined && { faq: faq.data }),
    ...(f.affiliateCommission !== undefined && { affiliate_commission_bps: Math.round(Number(f.affiliateCommission.replace(",", ".")) * 100) || null }),
    access_days: f.type !== "fisico" && f.accessDays ? Number(f.accessDays) : null,
    renewal_percent: f.type !== "fisico" && f.renewalPercent ? Number(f.renewalPercent) : null,
    license_device_limit: f.type === "sistema" && f.licenseDeviceLimit ? Number(f.licenseDeviceLimit) : null,
    weight_grams: f.type === "fisico" && f.weightGrams ? Number(f.weightGrams) : null,
    width_mm: f.type === "fisico" && f.widthMm ? Number(f.widthMm) : null,
    height_mm: f.type === "fisico" && f.heightMm ? Number(f.heightMm) : null,
    length_mm: f.type === "fisico" && f.lengthMm ? Number(f.lengthMm) : null,
    status: f.status,
    publish_at: f.publishAt ? f.publishAt + "Z" : null,
    promo_price_cents: promo,
    promo_starts_at: f.promoStarts ? f.promoStarts + "Z" : null,
    promo_ends_at: f.promoEnds ? f.promoEnds + "Z" : null,
    sku: f.sku || null,
    merchant_enabled: merchantEnabled,
    ...(f.merchantBrand !== undefined && { merchant_brand: f.merchantBrand || null }),
    ...(f.merchantCondition !== undefined && { merchant_condition: f.merchantCondition }),
    ...(f.merchantGtin !== undefined && { gtin: f.merchantGtin || null }),
    seo_title: f.seoTitle || null,
    seo_description: f.seoDescription || null,
  };

  let id: string;
  let previousSlug = row.slug;
  if (f.id) {
    const before = await db.from("products").select("slug").eq("id", f.id).maybeSingle();
    if (before.error || !before.data) return { error: "Não foi possível localizar o produto." };
    previousSlug = before.data.slug;
    // Não sobrescreve métricas (avaliação, vendas) na edição.
    const { rating: _r, reviews_count: _rc, sold_count: _s, ...updatable } = row;
    void _r; void _rc; void _s;
    const { error } = await db.from("products").update(updatable).eq("id", f.id);
    if (error?.code === "23503" && error.message.includes("product_suppliers_physical_product")) {
      return { error: "Retire o vínculo com o fornecedor antes de mudar o tipo do produto." };
    }
    if (error) return { error: error.message };
    id = f.id;
  } else {
    const { data, error } = await db.from("products").insert(row).select("id").single();
    if (error) return { error: error.code === "23505" ? "Já existe um produto com esse nome." : error.message };
    id = data.id;
  }
  invalidateProduct(id, previousSlug, row.slug);
  redirect("/admin/produtos");
}
