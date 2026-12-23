import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog/repository";

/** GET /api/produtos?ids=a,b ou ?slugs=x,y — usado por favoritos e "vistos recentemente". */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 50);
  const slugs = (url.searchParams.get("slugs") ?? "").split(",").filter(Boolean).slice(0, 50);
  if (ids.length === 0 && slugs.length === 0) return NextResponse.json({ products: [] });
  const all = await getProducts();
  const keys = ids.length ? ids : slugs;
  const byKey = new Map(all.map((p) => [ids.length ? p.id : p.slug, p]));
  const products = keys.map((k) => byKey.get(k)).filter(Boolean);
  return NextResponse.json({ products }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
