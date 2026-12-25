"use client";
import { useEffect, useState } from "react";
import type { ProductCardData } from "@/lib/catalog/product-display";

/** Busca produtos por id ou slug na API (lista vinda do navegador: favoritos, vistos). */
export function useProducts(kind: "ids" | "slugs", keys: string[], enabled = true) {
  const [products, setProducts] = useState<ProductCardData[] | null>(null);
  const key = keys.join(",");
  useEffect(() => {
    if (!enabled || !key) return;
    const ctrl = new AbortController();
    fetch(`/api/produtos?${kind}=${encodeURIComponent(key)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setProducts(d.products))
      .catch(() => {});
    return () => ctrl.abort();
  }, [kind, key, enabled]);
  // Lista vazia não precisa de requisição.
  return enabled && !key ? [] : products;
}
