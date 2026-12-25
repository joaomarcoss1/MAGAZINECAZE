import "server-only";
import { unstable_cache } from "next/cache";
import { isDemoMode } from "@/lib/config";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";
import { catalogLifetime, catalogTag, productSlugTag, productTag } from "./cache-tags";
import { sitemapBlockSize, sitemapIds } from "./sitemap-blocks";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import { categories, products } from "./seed";
import type { AdminCatalogQuery } from "./admin-query";
import { pageSize, priceRanges } from "./pagination";
import type { Category, Product, ProductImage, ProductQuery, ProductVariant } from "./types";

const seedCategories = isCatalogOnly(process.env) ? [] : categories;
const seedProducts = isCatalogOnly(process.env) ? [] : products;

/**
 * Camada de acesso ao catálogo. Lê do Supabase quando configurado;
 * caso contrário, usa o catálogo de exemplo (modo demonstração).
 */

type ProductRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  type: Product["type"];
  category_slug: string;
  price_cents: number;
  compare_at_cents: number | null;
  rating: number;
  reviews_count: number;
  sold_count: number;
  badge: string | null;
  cover_theme: Product["coverTheme"];
  cover_icon: string;
  image_url: string | null;
  highlights: string[];
  specs: Record<string, string>;
  stock: number | null;
  presentation_video_id?: string | null;
  faq?: Product["faq"];
  affiliate_commission_bps?: number | null;
  access_days?: number | null;
  renewal_percent?: number | null;
  license_device_limit?: number | null;
  weight_grams?: number | null;
  width_mm?: number | null;
  height_mm?: number | null;
  length_mm?: number | null;
  featured: boolean;
  active: boolean;
  delivery_path: string | null;
  external_url?: string | null;
  external_store?: Product["externalStore"];
  created_at: string;
  status?: Product["status"];
  publish_at?: string | null;
  sku?: string | null;
  merchant_enabled?: boolean;
  merchant_brand?: string | null;
  merchant_condition?: Product["merchantCondition"];
  gtin?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  promo_price_cents?: number | null;
  promo_starts_at?: string | null;
  promo_ends_at?: string | null;
};

export function rowToProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    description: r.description,
    type: r.type,
    categorySlug: r.category_slug,
    priceCents: r.price_cents,
    compareAtCents: r.compare_at_cents,
    rating: Number(r.rating),
    reviewsCount: r.reviews_count,
    soldCount: r.sold_count,
    badge: r.badge,
    coverTheme: r.cover_theme,
    coverIcon: r.cover_icon,
    imageUrl: r.image_url,
    highlights: r.highlights ?? [],
    specs: r.specs ?? {},
    stock: r.stock,
    presentationVideoId: r.presentation_video_id,
    faq: r.faq,
    affiliateCommissionBps: r.affiliate_commission_bps,
    accessDays: r.access_days,
    renewalPercent: r.renewal_percent,
    licenseDeviceLimit: r.license_device_limit,
    weightGrams: r.weight_grams,
    widthMm: r.width_mm,
    heightMm: r.height_mm,
    lengthMm: r.length_mm,
    featured: r.featured,
    active: r.active,
    deliveryPath: r.delivery_path,
    externalUrl: r.external_url ?? null,
    externalStore: r.external_store ?? null,
    createdAt: r.created_at,
    status: r.status,
    publishAt: r.publish_at,
    sku: r.sku,
    merchantEnabled: r.merchant_enabled,
    merchantBrand: r.merchant_brand,
    merchantCondition: r.merchant_condition,
    gtin: r.gtin,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    promoPriceCents: r.promo_price_cents,
    promoStartsAt: r.promo_starts_at,
    promoEndsAt: r.promo_ends_at,
  };
}

export function productToRow(p: Omit<Product, "id" | "createdAt">): Omit<ProductRow, "id" | "created_at"> {
  return {
    slug: p.slug,
    title: p.title,
    subtitle: p.subtitle,
    description: p.description,
    type: p.type,
    category_slug: p.categorySlug,
    price_cents: p.priceCents,
    compare_at_cents: p.compareAtCents,
    rating: p.rating,
    reviews_count: p.reviewsCount,
    sold_count: p.soldCount,
    badge: p.badge,
    cover_theme: p.coverTheme,
    cover_icon: p.coverIcon,
    image_url: p.imageUrl,
    highlights: p.highlights,
    specs: p.specs,
    stock: p.stock,
    featured: p.featured,
    active: p.active,
    delivery_path: p.deliveryPath,
    // Só envia as colunas de parceiro quando há link: salvar um produto próprio funciona mesmo sem a migração 0080.
    ...(p.externalUrl && { external_url: p.externalUrl, external_store: p.externalStore }),
  };
}

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function applyQuery(list: Product[], q: ProductQuery): Product[] {
  if (q.attribute) return [];
  let out = list.filter((p) => p.active);
  if (q.category) out = out.filter((p) => p.categorySlug === q.category);
  if (q.type) out = out.filter((p) => p.type === q.type);
  if (q.maxPrice !== undefined) out = out.filter((p) => p.priceCents > 0 && p.priceCents <= q.maxPrice!);
  if (q.q) {
    const terms = normalize(q.q).split(/\s+/).filter(Boolean);
    out = out.filter((p) => {
      const hay = normalize(`${p.title} ${p.subtitle} ${p.description} ${p.categorySlug}`);
      return terms.every((t) => hay.includes(t));
    });
  }
  const sorters: Record<string, (a: Product, b: Product) => number> = {
    "mais-vendidos": (a, b) => b.soldCount - a.soldCount,
    "menor-preco": (a, b) => a.priceCents - b.priceCents,
    "maior-preco": (a, b) => b.priceCents - a.priceCents || b.id.localeCompare(a.id),
    avaliacao: (a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount,
    novidades: (a, b) => b.createdAt.localeCompare(a.createdAt),
    relevancia: (a, b) => Number(b.featured) - Number(a.featured) || b.soldCount - a.soldCount,
  };
  const sort = sorters[q.sort ?? "relevancia"] ?? sorters.relevancia;
  // Produtos de parceiros não têm preço/vendas nossos: ficam depois dos próprios ao ordenar.
  out = out.sort((a, b) => Number(Boolean(a.externalUrl)) - Number(Boolean(b.externalUrl)) || sort(a, b) || a.id.localeCompare(b.id));
  return out;
}

const baseColumns = "id,slug,title,subtitle,description,type,category_slug,price_cents,compare_at_cents,rating,reviews_count,sold_count,badge,cover_theme,cover_icon,image_url,highlights,specs,stock,featured,active,created_at,access_days";
// Colunas de produtos parceiros (migração 0080). Se o banco ainda não as tem, o catálogo segue sem elas.
let partnerColumns = ",external_url,external_store";
const columns = () => baseColumns + partnerColumns;

async function withPartnerColumns<T extends { error: { code?: string } | null }>(run: (cols: string) => PromiseLike<T>): Promise<T> {
  const result = await run(columns());
  if (result.error?.code !== "42703" || !partnerColumns) return result;
  console.warn("[catalog] colunas de parceiros ausentes; aplique a migração 0080_external_products.sql");
  partnerColumns = "";
  return run(columns());
}

export async function getProductPage(query: ProductQuery = {}) {
  const standard = !query.q && !query.category && !query.attribute && query.maxPrice === undefined && !query.type && (query.page ?? 1) <= 250;
  return !isDemoMode && standard ? cachedProductPage(query, true) : fetchProducts(query, true);
}

export async function getAdminProductPage(query: AdminCatalogQuery) {
  const db = await createClient();
  if (!db) {
    if (query.status && query.status !== "active") return { products: [], total: 0 };
    return getProductPage({ ...query, sort: "novidades" });
  }
  const from = ((query.page ?? 1) - 1) * pageSize;
  const result = await withPartnerColumns((cols) => db.rpc("admin_catalog_matches", {
    p_term: query.q || null, p_category: query.category || null, p_type: query.type ?? null, p_status: query.status ?? null,
  }, { count: "exact" }).select(`${cols},status,publish_at,sku`)
    .order("created_at", { ascending: false }).order("id").range(from, from + pageSize - 1));
  if (result.error && result.status !== 416) throw new Error("Não foi possível carregar os produtos.");
  const products = ((result.data ?? []) as unknown as Omit<ProductRow, "delivery_path">[])
    .map((row) => rowToProduct({ ...row, delivery_path: null }));
  return { products, total: result.count ?? 0 };
}

export async function getProducts(query: ProductQuery = {}): Promise<Product[]> {
  return (await (isDemoMode ? fetchProducts(query, false) : cachedProductPage(query, false))).products;
}

const cachedProductPage = unstable_cache(fetchProducts, ["catalog-list"], {
  tags: [catalogTag], revalidate: catalogLifetime,
});

async function fetchProducts(query: ProductQuery, count: boolean) {
  const limit = Math.min(500, Math.max(1, query.limit ?? pageSize));
  const from = ((query.page ?? 1) - 1) * limit;
  const db = createPublicClient();
  if (!db) {
    const all = applyQuery(seedProducts, query);
    return { products: all.slice(from, from + limit), total: all.length };
  }

  const options = count ? { count: "exact" as const } : undefined;
  const result = await withPartnerColumns((cols) => {
  let request = (query.q || query.category || query.attribute)
    ? db.rpc("catalog_matches", matchArgs(query), options)
    : db.from("catalog_readable_products").select(cols, options).eq("active", true);
  if (query.type) request = request.eq("type", query.type);
  if (query.maxPrice !== undefined) request = request.gt("price_cents", 0).lte("price_cents", query.maxPrice);

  switch (query.sort) {
    case "mais-vendidos": request = request.order("sold_count", { ascending: false }); break;
    case "menor-preco": request = request.order("price_cents"); break;
    case "maior-preco": request = request.order("price_cents", { ascending: false }).order("id", { ascending: false }); break;
    case "avaliacao": request = request.order("rating", { ascending: false }).order("reviews_count", { ascending: false }); break;
    case "novidades": request = request.order("created_at", { ascending: false }); break;
    default: request = request.order("featured", { ascending: false }).order("sold_count", { ascending: false });
  }
  if (query.sort !== "maior-preco") request = request.order("id");
  return request.select(cols).range(from, from + limit - 1);
  });
  if (result.error && result.status !== 416) {
    console.error("[catalog]", result.error.code);
    throw new Error("Não foi possível carregar o catálogo.");
  }
  const products = ((result.data ?? []) as unknown as Omit<ProductRow, "delivery_path">[])
    .map((row) => rowToProduct({ ...row, delivery_path: null }));
  return { products, total: result.count ?? 0 };
}

function matchArgs(query: ProductQuery) {
  return { term: query.q || null, category: query.category || null,
    attr_name: query.attribute?.name ?? null, attr_value: query.attribute?.value ?? null };
}

type Facet = { kind: "category" | "type" | "price" | "attribute"; facet: string; label: string; total: number };

export async function getCatalogFacets(query: ProductQuery): Promise<Facet[]> {
  const standard = !query.q && !query.category && !query.attribute && query.maxPrice === undefined && !query.type;
  return !isDemoMode && standard ? cachedFacets() : fetchCatalogFacets(query);
}

const cachedFacets = unstable_cache(() => fetchCatalogFacets({}), ["catalog-facets"], {
  tags: [catalogTag], revalidate: catalogLifetime,
});

async function fetchCatalogFacets(query: ProductQuery): Promise<Facet[]> {
  const db = createPublicClient();
  if (!db) {
    const count = (patch: ProductQuery) => applyQuery(seedProducts, { ...query, ...patch }).length;
    return [
      ...seedCategories.map((c) => ({ kind: "category" as const, facet: c.slug, label: "", total: count({ category: c.slug }) })),
      ...Array.from(new Set(seedProducts.map((p) => p.type)), (type) => ({
        kind: "type" as const, facet: type, label: "", total: count({ type }),
      })),
      ...priceRanges.map((maxPrice) => ({ kind: "price" as const, facet: String(maxPrice), label: "", total: count({ maxPrice }) })),
    ];
  }
  const result = await db.rpc("catalog_facets", {
    ...matchArgs(query), product_type: query.type ?? null, max_price: query.maxPrice ?? null,
  });
  if (result.error) throw new Error("Não foi possível carregar os filtros.");
  return result.data as Facet[];
}

export const getCatalogSitemapIds = unstable_cache(async () => {
  if (isEditorialOnly(process.env)) return ["paginas"];
  const db = createPublicClient();
  if (!db) return sitemapIds(seedProducts.filter((p) => p.active).length, seedCategories.length);
  const [products, categories] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }).eq("active", true),
    db.from("categories").select("slug", { count: "exact", head: true }),
  ]);
  if (products.error || categories.error) throw new Error("Não foi possível contar as URLs.");
  return sitemapIds(products.count ?? 0, categories.count ?? 0);
}, ["catalog-sitemap-index"], { tags: [catalogTag], revalidate: catalogLifetime });

export const getCatalogSitemapSlugs = unstable_cache(async (table: "products" | "categories", offset: number) => {
  const db = createPublicClient();
  if (!db) {
    const rows = table === "products" ? seedProducts.filter((p) => p.active) : seedCategories;
    return rows.map((p) => p.slug).sort().slice(offset, offset + sitemapBlockSize);
  }
  const slugs: string[] = [];
  const pageLength = 500;
  for (let from = offset; from < offset + sitemapBlockSize; from += pageLength) {
    let request = db.from(table).select("slug").order("slug").range(from, from + pageLength - 1);
    if (table === "products") request = request.eq("active", true);
    const result = await request;
    if (result.status === 416) break;
    if (result.error) throw new Error("Não foi possível carregar o sitemap.");
    slugs.push(...result.data.map((row) => row.slug));
    if (result.data.length < pageLength) break;
  }
  return slugs;
}, ["catalog-sitemap-block"], { tags: [catalogTag], revalidate: catalogLifetime });

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (isDemoMode) return seedProducts.find((p) => p.slug === slug && p.active) ?? null;
  return unstable_cache(fetchProductBySlug, ["product-details", slug], {
    tags: [productSlugTag(slug)], revalidate: catalogLifetime,
  })(slug);
}

async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const db = createPublicClient();
  if (!db) return null;
  const { data, error } = await withPartnerColumns((cols) => db.from("catalog_readable_products").select(`${cols},seo_title,seo_description,presentation_video_id,faq`).eq("slug", slug).eq("active", true).maybeSingle());
  if (error) throw new Error("Não foi possível carregar o produto.");
  return data ? rowToProduct({ ...(data as unknown as ProductRow), delivery_path: null }) : null;
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  return getProductsByKeys("id", ids);
}

/** Busca direta por id ou slug (no máximo 50), sem carregar o catálogo inteiro. */
export async function getProductsByKeys(field: "id" | "slug", keys: string[]): Promise<Product[]> {
  const wanted = [...new Set(keys)].slice(0, 50);
  if (wanted.length === 0) return [];
  const db = createPublicClient();
  if (!db) return seedProducts.filter((p) => wanted.includes(field === "id" ? p.id : p.slug) && p.active);
  const { data } = await withPartnerColumns((cols) => db.from("catalog_readable_products").select(cols).in(field, wanted).eq("active", true));
  return ((data ?? []) as unknown as Omit<ProductRow, "delivery_path">[]).map((row) => rowToProduct({ ...row, delivery_path: null }));
}

export async function getProductReviews(id: string) {
  if (isDemoMode) return [];
  return unstable_cache(async () => {
    const db = createPublicClient();
    if (!db) return [];
    const result = await db.from("product_reviews").select("id,score,body,reply,created_at")
      .eq("product_id", id).order("created_at", { ascending: false }).order("id").limit(10);
    return result.data ?? [];
  }, ["product-reviews", id], { tags: [productTag(id)], revalidate: catalogLifetime })();
}

export async function getProductImages(id: string): Promise<ProductImage[]> {
  if (isDemoMode) return [];
  return unstable_cache(fetchProductImages, ["product-images", id], {
    tags: [productTag(id)], revalidate: catalogLifetime,
  })(id);
}

async function fetchProductImages(id: string): Promise<ProductImage[]> {
  const db = createPublicClient();
  if (!db) return [];
  const { data, error } = await db.from("product_images").select("url,alt,position")
    .eq("product_id", id).order("position").limit(12);
  if (error) throw new Error("Não foi possível carregar as imagens.");
  return data ?? [];
}

const cachedCategories = unstable_cache(async (): Promise<Category[]> => {
  const db = createPublicClient();
  if (!db) return seedCategories;
  const { data, error } = await db.from("categories").select("*").order("position");
  if (error) throw new Error("Não foi possível carregar as categorias.");
  return (data ?? []).map((c) => ({
    slug: c.slug,
    parentSlug: c.parent_slug,
    name: c.name,
    description: c.description,
    icon: c.icon,
    theme: c.theme,
  }));
}, ["catalog-categories"], { tags: [catalogTag], revalidate: catalogLifetime });

export function getCategories(): Promise<Category[]> {
  return isDemoMode ? Promise.resolve(seedCategories) : cachedCategories();
}

export async function getCategory(slug: string): Promise<Category | null> {
  const db = createPublicClient();
  if (!db) return seedCategories.find((category) => category.slug === slug) ?? null;
  const { data, error } = await db.from("categories").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error("Não foi possível carregar a categoria.");
  return data ? { slug: data.slug, parentSlug: data.parent_slug, name: data.name,
    description: data.description, icon: data.icon, theme: data.theme } : null;
}

export async function getProductRecommendations(product: Product) {
  return unstable_cache(async () => {
    const db = createPublicClient();
    const result = await db?.rpc("product_recommendations", { p_product: product.id });
    const ids: string[] = (result?.data ?? []).map((row: { product_id: string }) => row.product_id);
    const indexed = new Map((await getProductsByIds(ids)).map((item) => [item.id, item]));
    const recommendations = ids.flatMap((id) => indexed.get(id) ?? []);
    return recommendations.length
      ? { products: recommendations, purchaseBased: true }
      : { products: await getRelatedProducts(product), purchaseBased: false };
  }, ["product-recommendations", product.id], { tags: [catalogTag], revalidate: catalogLifetime })();
}

export async function getRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  const all = await getProducts({ category: product.categorySlug, sort: "mais-vendidos", limit: limit + 1 });
  const related = all.filter((p) => p.id !== product.id);
  if (related.length >= limit) return related.slice(0, limit);
  const extra = (await getProducts({ sort: "mais-vendidos", limit: limit * 2 + 1 })).filter(
    (p) => p.id !== product.id && !related.some((r) => r.id === p.id),
  );
  return [...related, ...extra].slice(0, limit);
}

export async function getKitDetails(id: string): Promise<{ available: boolean | null; items: { title: string; quantity: number }[] }> {
  const db = createPublicClient();
  if (!db) return { available: null, items: [] };
  const { data, error } = await db.rpc("catalog_kit_details", { p_kit: id });
  if (error) throw new Error("Não foi possível consultar a composição do kit.");
  return data ?? { available: null, items: [] };
}

export async function getProductVariants(productIds: string[]): Promise<ProductVariant[]> {
  const db = createPublicClient();
  if (!db || !productIds.length) return [];
  const { data, error } = await db.from("product_variants").select("id,product_id,sku,options,price_cents,stock")
    .in("product_id", productIds).order("sku");
  if (error) throw new Error("Não foi possível consultar as variações.");
  return (data ?? []).map(({ options, ...row }) => ({ ...row, label: Object.entries(options ?? {})
    .map(([key, value]) => key + ": " + String(value)).join(" · ") || row.sku }));
}
