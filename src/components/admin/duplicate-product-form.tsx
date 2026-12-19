"use client";

import { useActionState } from "react";
import { duplicateProduct } from "@/app/admin/produtos/duplicar";

export function DuplicateProductForm({ id }: { id: string }) {
  const [error, action, pending] = useActionState(duplicateProduct.bind(null, id), "");
  return (
    <form action={action} className="space-y-2">
      <button type="submit" disabled={pending} className="rounded-lg border border-areia-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-60">
        {pending ? "Duplicando…" : "Duplicar como rascunho"}
      </button>
      <p className="text-sm text-ink-600">A cópia leva o conteúdo, os atributos e as opções. Revise as imagens, o estoque e a entrega antes de publicar.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
