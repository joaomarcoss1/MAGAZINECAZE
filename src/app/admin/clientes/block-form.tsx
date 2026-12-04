"use client";

import { useActionState } from "react";
import { formatDate } from "@/lib/format";
import { setCustomerCheckoutBlock } from "./actions";

export function CustomerBlockForm({ id, blockedAt }: { id: string; blockedAt: string | null }) {
  const [state, action, pending] = useActionState(setCustomerCheckoutBlock.bind(null, id), { message: "" });
  return (
    <form action={action} className="space-y-2 rounded-xl border border-areia-200 bg-white p-4">
      <h2 className="text-xl font-extrabold">Novas compras</h2>
      <p className="text-sm">{blockedAt ? "Bloqueadas desde " + formatDate(blockedAt) : "Permitidas para este cadastro"}</p>
      <input type="hidden" name="blocked" value={blockedAt ? "no" : "yes"} />
      {!blockedAt && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirm" required /> Confirmo o bloqueio de novas compras
        </label>
      )}
      <button disabled={pending} className="rounded-lg border border-areia-300 px-3 py-2 text-sm font-semibold disabled:opacity-60">
        {blockedAt ? "Desbloquear compras" : "Bloquear novas compras"}
      </button>
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </form>
  );
}
