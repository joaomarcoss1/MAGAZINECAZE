"use client";

import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function RecentPurchases({ productId }: { productId: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const db = createClient();
    if (!db) return;
    const controller = new AbortController();
    void db.rpc("product_recent_purchases", { p_product: productId }).abortSignal(controller.signal).then(({ data, error }) => {
      const total = Number(data);
      if (!controller.signal.aborted && !error && Number.isSafeInteger(total) && total > 0) setCount(total);
    });
    return () => controller.abort();
  }, [productId]);

  if (!count) return null;
  return (
    <span className="flex items-center gap-1 text-sm text-ink-500">
      <Users className="size-4" aria-hidden />
      Comprado {count.toLocaleString("pt-BR")} {count === 1 ? "vez" : "vezes"} nas últimas 24 horas
    </span>
  );
}
