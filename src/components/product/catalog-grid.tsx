"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { loadCatalogPage } from "@/app/produtos/catalog-actions";
import { pageSize, type CatalogParams } from "@/lib/catalog/pagination";
import type { ProductCardData } from "@/lib/catalog/product-display";
import { Button } from "@/components/ui/button";

const ExtraProductCard = dynamic(() => import("./product-card").then((module) => module.ProductCard));

export function CatalogGrid({ initialIds, children, page, total, filters }: {
  initialIds: string[];
  children: ReactNode;
  page: number;
  total: number;
  filters: CatalogParams;
}) {
  const [loaded, setLoaded] = useState({ products: [] as ProductCardData[], page, total });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function more() {
    if (loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const next = loaded.page + 1;
      const result = await loadCatalogPage({ ...filters, pagina: String(next) });
      const known = new Set([...initialIds, ...loaded.products.map((product) => product.id)]);
      setLoaded({ products: [...loaded.products, ...result.products.filter((product) => !known.has(product.id))],
        page: next, total: result.total });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {children}
        {loaded.products.map((product) => <ExtraProductCard key={product.id} product={product} />)}
      </div>
      <div className="mt-6 space-y-2 text-center sm:hidden">
        {loaded.page * pageSize < loaded.total && (
          <Button variant="outline" disabled={loading} onClick={more}>
            {loading ? "Carregando…" : "Carregar mais"}
          </Button>
        )}
        {failed && <p role="alert" className="text-sm">Não foi possível carregar mais produtos. Tente novamente.</p>}
      </div>
    </>
  );
}
