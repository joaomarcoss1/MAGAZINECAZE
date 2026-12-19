import type { Metadata } from "next";
import { listingSeo } from "@/lib/catalog/seo";
import { CatalogView, type CatalogParams } from "@/components/product/catalog-view";

export async function generateMetadata({ searchParams }: { searchParams: Promise<CatalogParams> }): Promise<Metadata> {
  return { title: "Todos os produtos", ...listingSeo("/produtos", await searchParams) };
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<CatalogParams> }) {
  const params = await searchParams;
  return <CatalogView params={params} basePath="/produtos" title={params.q ? "Busca" : "Todos os produtos"} />;
}
