"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { requestOrderReturn } from "./actions";

export function ReturnRequestForm({ id, cancellation = false }: { id: string; cancellation?: boolean }) {
  const [state, action, pending] = useActionState(requestOrderReturn.bind(null, id), {});
  return (
    <form action={action} className="grid max-w-lg gap-4">
      {cancellation ? <input type="hidden" name="kind" value="cancel" /> : <>
      <p className="text-sm text-ink-600">Use esta opção para todos os produtos físicos do pedido. Para uma devolução parcial, fale com o atendimento.</p>
      <label>O que você precisa?
        <select name="kind" className={inputClass} defaultValue="return"><option value="return">Devolução</option><option value="exchange">Troca</option></select>
      </label>
      <label>Detalhes da solicitação
        <textarea name="reason" required minLength={5} maxLength={1200} rows={4} className={inputClass + " h-auto py-2"} />
      </label>
      </>}
      <Button disabled={pending} type="submit">{cancellation ? "Solicitar cancelamento" : "Registrar solicitação"}</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
