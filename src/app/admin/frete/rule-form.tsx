"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { FreeShippingRule } from "@/lib/shipping/free-shipping";
import { saveFreeShippingRule } from "./actions";

const field = "mt-1 w-full rounded-lg border border-areia-200 bg-white px-3 py-2";

export function RuleForm({ rule }: { rule?: FreeShippingRule }) {
  const [state, action, pending] = useActionState(saveFreeShippingRule, {});
  return (
    <form action={action} aria-label={rule ? "Editar " + rule.name : "Nova regra"} className="rounded-xl border border-areia-200 p-4">
      {rule && <input type="hidden" name="id" value={rule.id} />}
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <label>Nome da regra<input name="name" className={field} required maxLength={80} defaultValue={rule?.name} /></label>
        <label>Valor mínimo (R$)<input name="minimum_cents" className={field} required inputMode="decimal" maxLength={10}
          defaultValue={rule ? (rule.minimum_cents / 100).toFixed(2).replace(".", ",") : undefined} /></label>
        <label>CEP inicial<input name="cep_start" className={field} required inputMode="numeric" maxLength={9} defaultValue={rule?.cep_start} /></label>
        <label>CEP final<input name="cep_end" className={field} required inputMode="numeric" maxLength={9} defaultValue={rule?.cep_end} /></label>
        <label className="flex items-center gap-2"><input name="enabled" type="checkbox" defaultChecked={rule?.enabled ?? true} /> Regra ativa</label>
        <Button type="submit" variant="outline" disabled={pending}>{rule ? "Salvar alterações" : "Criar regra"}</Button>
      </div>
      {state.message && <p className="mt-2 text-sm" role={state.saved ? "status" : "alert"}>{state.message}</p>}
    </form>
  );
}
