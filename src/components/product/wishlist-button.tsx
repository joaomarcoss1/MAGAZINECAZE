"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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

  useEffect(() => {
    if (initialSaved !== undefined) return;
    const db = createClient();
    if (!db) return;
    const controller = new AbortController();
    void db.auth.getSession().then(async ({ data: { session } }) => {
      if (!session || controller.signal.aborted) return;
      const result = await db.from("customer_wishlist").select("product_id").eq("product_id", productId)
        .abortSignal(controller.signal).maybeSingle();
      if (!controller.signal.aborted && !result.error) setSaved(Boolean(result.data));
    });
    return () => controller.abort();
  }, [initialSaved, productId]);

  async function toggle() {
    const db = createClient();
    if (!db || pending) return;
    setPending(true);
    setError(false);
    try {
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
