"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { queueFiscalDocument } from "./actions";

export function FiscalForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(queueFiscalDocument.bind(null, orderId), {});
  return (
    <form action={action} className="grid max-w-2xl gap-3 text-sm">
      <label>Documento fiscal
        <select name="kind" className={inputClass}>
          <option value="nfe">NF-e</option><option value="nfse">NFS-e municipal</option><option value="nfsen">NFS-e Nacional</option>
        </select>
      </label>
      <label>JSON fiscal de homologação
        <textarea name="payload" className={inputClass + " h-auto py-2 font-mono"} rows={4} required maxLength={61_440} />
      </label>
      <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required /> Revisei o documento e usei dados de teste.</label>
      <Button type="submit" variant="outline" size="sm" className="justify-self-start" disabled={pending}>Enfileirar homologação</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
