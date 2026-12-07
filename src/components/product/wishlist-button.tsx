"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WishlistButton({ productId, returnPath, initialSaved }: {
  productId: string;
  returnPath: string;
  initialSaved?: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved ?? false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const mutation = useRef(0);

  useEffect(() => {
    if (initialSaved !== undefined) return;
    const controller = new AbortController();
    const version = mutation.current;
    async function loadSaved() {
      const { createClient } = await import("@/lib/supabase/client");
      const db = createClient();
      if (!db || controller.signal.aborted) return;
      const { data: { session } } = await db.auth.getSession();
      if (!session || controller.signal.aborted) return;
      const result = await db.from("customer_wishlist").select("product_id").eq("product_id", productId)
        .abortSignal(controller.signal).maybeSingle();
      if (!controller.signal.aborted && version === mutation.current && !result.error) setSaved(Boolean(result.data));
    }
    void loadSaved().catch(() => {});
    return () => controller.abort();
  }, [initialSaved, productId]);

  async function toggle() {
    if (pending) return;
    mutation.current++;
    setPending(true);
    setError(false);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const db = createClient();
      if (!db) return;
      const auth = await db.auth.getUser();
      if (!auth.data.user) {
        router.push("/entrar?" + new URLSearchParams({ next: returnPath }));
        return;
      }
      const current = await db.from("customer_wishlist").select("product_id").eq("product_id", productId).maybeSingle();
      if (current.error) throw current.error;
      const target = !current.data;
      const result = target
        ? await db.from("customer_wishlist").upsert({ product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
        : await db.from("customer_wishlist").delete().eq("product_id", productId);
      if (result.error) throw result.error;
      setSaved(target);
      if (initialSaved !== undefined) router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <Button type="button" variant="outline" size="sm" aria-pressed={saved} disabled={pending} onClick={toggle}>
        <Heart className={saved ? "size-4 fill-current" : "size-4"} aria-hidden />
        {saved ? "Remover da lista de desejos" : "Salvar na lista de desejos"}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-coral-600">Não foi possível atualizar a lista.</p>}
    </div>
  );
}
