"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import type { OrderReturn } from "@/lib/order-returns";
import { manageReturn } from "./actions";

export function ManageReturnForm({ request, reverseEnabled }: { request: OrderReturn; reverseEnabled: boolean }) {
  const [state, action, pending] = useActionState(manageReturn.bind(null, request.id), {});
  return (
    <div className="space-y-3">
      {request.status === "requested" && request.kind === "cancel" && (
        <form action={action}>
          <Button type="submit" name="status" value="approved" variant="outline" size="sm" disabled={pending}>Aprovar cancelamento</Button>
        </form>
      )}
      {request.status === "requested" && request.kind !== "cancel" && (
        <>
          {reverseEnabled && !request.reverse_started_at && (
            <form action={action}><Button type="submit" variant="outline" size="sm" name="reverse" value="1" disabled={pending}>Preparar postagem reversa no Melhor Envio</Button></form>
          )}
          {request.reverse_label_id && <p className="text-sm">Identificador da postagem reversa {request.reverse_label_id}</p>}
          <form action={action} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="status" value="authorized" />
            <Field label="Código de postagem da devolução" name="code" required maxLength={48} />
            <Button type="submit" variant="outline" size="sm" disabled={pending}>Disponibilizar código</Button>
          </form>
        </>
      )}
      {request.status === "authorized" && (
        <form action={action}>
          <Button type="submit" name="status" value="received" variant="outline" size="sm" disabled={pending}>Confirmar recebimento</Button>
        </form>
      )}
      {request.status === "received" && request.kind === "exchange" && (
        <form action={action}>
          <Button type="submit" name="status" value="exchanged" variant="outline" size="sm" disabled={pending}>Confirmar troca concluída</Button>
        </form>
      )}
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </div>
  );
}
