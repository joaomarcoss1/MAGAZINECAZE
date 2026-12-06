"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import type { FiscalEnvironment } from "@/lib/fiscal/focus";
import { queueFiscalCancellation } from "./actions";

export function FiscalCancelForm({ documentId, environment }: { documentId: string; environment: FiscalEnvironment }) {
  const production = environment === "production";
  const [state, action, pending] = useActionState(queueFiscalCancellation.bind(null, documentId), {});
  return (
    <details className="space-y-2">
      <summary className="cursor-pointer font-semibold">{production ? "Cancelar NF-e em produção" : "Cancelar documento de homologação"}</summary>
      <form action={action} className="grid max-w-xl gap-2">
        <input type="hidden" name="environment" value={environment} />
        <label>Justificativa
          <textarea name="reason" className={inputClass + " h-auto py-2"} rows={2} minLength={15} maxLength={255} required />
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required /> {production
          ? "Conferi com o contador a elegibilidade e confirmo o cancelamento fiscal em produção."
          : "Confirmo o cancelamento em homologação."}</label>
        <Button variant="outline" size="sm" type="submit" disabled={pending} className="justify-self-start">Enfileirar cancelamento</Button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </details>
  );
}
