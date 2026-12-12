"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { queueFiscalDocument } from "./actions";
import type { FiscalEnvironment } from "@/lib/fiscal/focus";

export function FiscalForm({ orderId, environment }: { orderId: string; environment: FiscalEnvironment }) {
  const [state, action, pending] = useActionState(queueFiscalDocument.bind(null, orderId), {});
  const production = environment === "production";
  return (
    <form action={action} className="grid max-w-2xl gap-3 text-sm">
      <input type="hidden" name="environment" value={environment} />
      <label>Documento fiscal
        <select name="kind" className={inputClass}>
          <option value="nfe">NF-e</option><option value="nfse">NFS-e municipal</option><option value="nfsen">NFS-e Nacional</option>
        </select>
      </label>
      <label>{production ? "JSON fiscal aprovado para produção" : "JSON fiscal de homologação"}
        <textarea name="payload" className={inputClass + " h-auto py-2 font-mono"} rows={4} required maxLength={61_440} />
      </label>
      <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required />
        {production ? "Revisei os dados com o contador e confirmo a emissão com validade fiscal." : "Revisei o documento e usei dados de teste."}
      </label>
      <Button type="submit" variant="outline" size="sm" className="justify-self-start" disabled={pending}>
        {production ? "Enfileirar emissão em produção" : "Enfileirar homologação"}
      </Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
