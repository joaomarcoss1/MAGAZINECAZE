import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog/repository";

/** Sugestões do campo de busca (autocomplete). */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ items: [] });
  const items = (await getProducts({ q, limit: 6 })).map((p) => ({
    slug: p.slug,
    title: p.title,
    type: p.type,
    priceCents: p.priceCents > 0 ? p.priceCents : null,
    coverTheme: p.coverTheme,
    coverIcon: p.coverIcon,
    imageUrl: p.imageUrl,
  }));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
