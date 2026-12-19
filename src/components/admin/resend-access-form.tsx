"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { resendOrderAccess } from "@/app/admin/pedidos/reenviar-acesso";

export function ResendAccessForm({ orderId, requestKey }: { orderId: string; requestKey: string }) {
  const [state, action, pending] = useActionState(resendOrderAccess.bind(null, orderId), { key: requestKey, message: "" });
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer font-semibold underline">Reenviar instruções de acesso</summary>
      <form action={action} className="mt-3 space-y-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="confirmar" required /> Enviar para o e-mail registrado no pedido</label>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>Agendar reenvio</Button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </details>
  );
}
