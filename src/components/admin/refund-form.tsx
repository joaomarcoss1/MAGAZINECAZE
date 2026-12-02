"use client";

import { useActionState } from "react";
import { refundOrder } from "@/app/admin/pedidos/reembolso";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function RefundForm({ orderId, requestKey, returnCaseId }: { orderId: string; requestKey: string; returnCaseId?: string }) {
  const [state, action, pending] = useActionState(refundOrder.bind(null, orderId, returnCaseId), { key: requestKey, message: "" });
  return (
    <details className="mt-2 text-left font-normal">
      <summary className="cursor-pointer text-brand-700">Reembolsar</summary>
      <form action={action} className="mt-2 space-y-2">
        {!returnCaseId && <Field label="Valor parcial em centavos" hint="Deixe em branco para devolver o saldo integral." name="centavos" inputMode="numeric" />}
        <label className="flex items-center gap-2"><input type="checkbox" name="confirmar" required /> Confirmo o reembolso</label>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>Solicitar reembolso</Button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </details>
  );
}
