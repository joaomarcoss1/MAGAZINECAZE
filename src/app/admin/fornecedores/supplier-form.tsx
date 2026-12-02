"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import { dispatchChannels, type Supplier } from "@/lib/suppliers";
import { saveSupplier } from "./actions";

export function SupplierForm({ supplier }: { supplier?: Supplier }) {
  const [state, action, pending] = useActionState(saveSupplier, {});
  const [channel, setChannel] = useState(supplier?.dispatch_channel ?? "email");
  return (
    <form action={action} aria-label={supplier ? "Editar " + supplier.name : "Novo fornecedor"}
      className="grid gap-3 rounded-xl border border-areia-200 p-4 sm:grid-cols-2">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <Field label="Nome do fornecedor" name="name" defaultValue={supplier?.name} required maxLength={120} />
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Canal de pedidos</span>
        <select name="dispatch_channel" className={inputClass} value={channel} onChange={(event) => setChannel(event.target.value as Supplier["dispatch_channel"])}>
          {Object.entries(dispatchChannels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      <Field label="E-mail de pedidos" name="order_email" type="email" defaultValue={supplier?.order_email ?? ""} required={channel === "email"} maxLength={254} />
      <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={supplier?.active ?? true} /> Fornecedor ativo</label>
      <Button type="submit" variant="outline" disabled={pending}>{supplier ? "Salvar fornecedor" : "Cadastrar fornecedor"}</Button>
      {state.message && <p role={state.saved ? "status" : "alert"} className="self-center text-sm">{state.message}</p>}
    </form>
  );
}
