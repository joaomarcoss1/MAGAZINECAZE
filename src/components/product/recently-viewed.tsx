"use client";
import { useEffect } from "react";
import { useRecent } from "@/store/wishlist";
import { useHydrated } from "@/components/cart/use-hydrated";
import { useProducts } from "./use-products";
import { ProductRail } from "./product-card";
import { SectionTitle } from "@/components/ui/section-title";

/** Registra a visita e mostra os outros produtos vistos recentemente. */
export function RecentlyViewed({ current }: { current: string }) {
  const hydrated = useHydrated();
  const slugs = useRecent((s) => s.slugs);
  const push = useRecent((s) => s.push);
  useEffect(() => {
    push(current);
  }, [current, push]);
  const others = slugs.filter((s) => s !== current).slice(0, 5);
  const products = useProducts("slugs", others, hydrated);
  if (!products || products.length === 0) return null;
  return (
    <section className="mt-14 animate-fade-in">
      <SectionTitle title="Vistos recentemente" subtitle="Continue de onde parou" />
      <ProductRail products={products} />
    </section>
  );
}
