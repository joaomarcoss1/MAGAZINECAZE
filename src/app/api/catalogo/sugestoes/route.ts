import { createPublicClient } from "@/lib/supabase/server";
import { categories, products } from "@/lib/catalog/seed";
import { isCatalogOnly } from "@/lib/env";

export async function GET(request: Request) {
  const term = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (term.length < 3 || term.length > 60) return Response.json([]);
  const db = createPublicClient();
  if (!db) {
    if (isCatalogOnly(process.env)) return Response.json([]);
    const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const matches = (s: string) => normalize(s).includes(normalize(term));
    return Response.json([
      ...products.filter((p) => p.active && matches(p.title)).slice(0, 5).map((p) => ({ kind: "product", slug: p.slug, title: p.title })),
      ...categories.filter((c) => matches(c.name)).slice(0, 3).map((c) => ({ kind: "category", slug: c.slug, title: c.name })),
    ]);
  }
  const { data, error } = await db.rpc("catalog_suggestions", { term });
  return Response.json(data ?? [], { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
