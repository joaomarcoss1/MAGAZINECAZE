import { NextResponse } from "next/server";
import { getProductsByKeys } from "@/lib/catalog/repository";
import { productCardData } from "@/lib/catalog/product-display";

const validKey = /^[A-Za-z0-9_-]{1,96}$/;

function keysFrom(value: string | null) {
  return (value ?? "").split(",").map((key) => key.trim()).filter((key) => validKey.test(key)).slice(0, 50);
}

/** GET /api/produtos?ids=a,b ou ?slugs=x,y — usado por favoritos e "vistos recentemente". */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ids = keysFrom(url.searchParams.get("ids"));
  const slugs = keysFrom(url.searchParams.get("slugs"));
  if (ids.length === 0 && slugs.length === 0) return NextResponse.json({ products: [] });
  const field = ids.length ? "id" : "slug";
  const keys = ids.length ? ids : slugs;
  const found = await getProductsByKeys(field, keys);
  const byKey = new Map(found.map((p) => [field === "id" ? p.id : p.slug, p]));
  // Mantém a ordem pedida (ex.: mais recente primeiro) e devolve só o necessário para o cartão.
  const products = keys.flatMap((key) => byKey.get(key) ?? []).map((product) => ({ ...productCardData(product), categorySlug: product.categorySlug }));
  return NextResponse.json({ products }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
