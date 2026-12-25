import { hotmartEbooks } from "@/lib/catalog/hotmart-ebooks";
import type { MetadataRoute } from "next";
import { notFound } from "next/navigation";
import { getCatalogSitemapIds, getCatalogSitemapSlugs } from "@/lib/catalog/repository";
import { guideEntries } from "@/lib/catalog/guides";
import { sitemapBlock } from "@/lib/catalog/sitemap-blocks";
import { store } from "@/lib/config";
import { isEditorialOnly } from "@/lib/env";

export const revalidate = 300;

export async function generateSitemaps() {
  return (await getCatalogSitemapIds()).map((id) => ({ id }));
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const name = await id;
  if (name === "paginas") return [
    { url: new URL("/", store.url).href, priority: 1 },
    ...(!isEditorialOnly(process.env) ? [{ url: new URL("/produtos", store.url).href, priority: 0.8 }] : []),
    { url: new URL("/selecao", store.url).href, priority: 0.8 },
    { url: new URL("/colecao-vendas", store.url).href, priority: 0.8 },
    ...hotmartEbooks.map(({ slug }) => ({ url: new URL("/ebook/" + slug, store.url).href, priority: 0.9 })),
    { url: new URL("/ajuda", store.url).href },
    { url: new URL("/guias", store.url).href },
    ...guideEntries.map(({ slug }) => ({ url: new URL("/guias/" + slug, store.url).href })),
  ];
  const block = sitemapBlock(name);
  if (!block || !(await getCatalogSitemapIds()).includes(name)) notFound();
  const slugs = await getCatalogSitemapSlugs(block.table, block.offset);
  if (!slugs.length) notFound();
  const path = block.table === "products" ? "produto" : "categoria";
  return slugs.map((slug) => ({ url: new URL(`/${path}/${encodeURIComponent(slug)}`, store.url).href }));
}
