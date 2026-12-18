"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { advanceSupplierItem } from "./actions";

export function SupplierItemForm({ id, status }: { id: number; status: "pending" | "forwarded" | "shipped" }) {
  const [state, action, pending] = useActionState(advanceSupplierItem, {});
  const transitions = { pending: ["forwarded", "Confirmar repasse"], forwarded: ["shipped", "Registrar postagem"],
    shipped: ["delivered", "Confirmar entrega"] } as const;
  const [next, label] = transitions[status];
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={next} />
      {status === "forwarded" && <Field label="Código de rastreio" name="tracking" required maxLength={48} />}
      <Button type="submit" variant="outline" size="sm" disabled={pending}>{label}</Button>
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </form>
  );
}
