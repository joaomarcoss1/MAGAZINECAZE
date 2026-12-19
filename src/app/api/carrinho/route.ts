import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProductVariants, getProductsByIds } from "@/lib/catalog/repository";

const item = z.object({ id: z.guid(), variantId: z.guid().optional(), quantity: z.number().int().min(1).max(10) });
const items = z.array(item).max(30).refine((rows) => new Set(rows.map((row) => row.id + ":" + (row.variantId ?? ""))).size === rows.length);
const headers = { "Cache-Control": "private, no-store" };

async function session() {
  const db = await createClient();
  if (!db) return null;
  const { data: { user } } = await db.auth.getUser();
  return user && { db, user };
}

export async function GET() {
  const auth = await session();
  if (!auth) return Response.json({ error: "Sessão necessária." }, { status: 401, headers });
  const { db, user } = auth;
  const stored = await db.from("customer_carts").select("items").eq("user_id", user.id).maybeSingle();
  if (stored.error) return Response.json({ error: "Carrinho indisponível." }, { status: 503, headers });
  const parsed = items.safeParse(stored.data?.items ?? []);
  const lines = parsed.success ? parsed.data : [];
  const ids = [...new Set(lines.map((line) => line.id))];
  const [products, variants] = await Promise.all([getProductsByIds(ids), getProductVariants(ids)]);
  return Response.json({ userId: user.id, items: lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.id);
    if (!product) return [];
    const options = variants.filter((option) => option.product_id === product.id);
    const variant = options.find((option) => option.id === line.variantId);
    if (line.variantId ? !variant : options.length > 0 && product.type === "fisico") return [];
    const { id, slug, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl } = product;
    return [{ id, slug, title: variant ? title + " — " + variant.label : title, type, priceCents: variant?.price_cents ?? priceCents,
      compareAtCents: variant ? null : compareAtCents, variantId: variant?.id, coverTheme, coverIcon, imageUrl, quantity: type === "fisico" ? line.quantity : 1 }];
  }) }, { headers });
}

export async function PUT(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
  const auth = await session();
  if (!auth) return new Response(null, { status: 401 });
  const parsed = items.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 422 });
  const { error } = await auth.db.from("customer_carts").upsert({
    user_id: auth.user.id, items: parsed.data, updated_at: new Date().toISOString(),
  });
  return new Response(null, { status: error ? 503 : 204, headers });
}
