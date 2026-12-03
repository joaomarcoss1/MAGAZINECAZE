"use client";

import { useActionState } from "react";
import { saveProductSupplier } from "@/app/admin/fornecedores/actions";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import type { ProductSupplier, Supplier } from "@/lib/suppliers";

const decimal = (value?: number) => value === undefined ? "" : (value / 100).toFixed(2).replace(".", ",");

export function ProductSupplierForm({ productId, suppliers, linked }: {
  productId: string;
  suppliers: Pick<Supplier, "id" | "name" | "active">[];
  linked: ProductSupplier | null;
}) {
  const [state, action, pending] = useActionState(saveProductSupplier.bind(null, productId), {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" aria-label="Fornecedor do produto">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Fornecedor</span>
        <select name="supplier_id" className={inputClass} required defaultValue={linked?.supplier_id ?? ""}>
          <option value="">Selecione um fornecedor</option>
          {suppliers.filter((supplier) => supplier.active || supplier.id === linked?.supplier_id)
            .map((supplier) => <option key={supplier.id} value={supplier.id} disabled={!supplier.active}>
              {supplier.name}{supplier.active ? "" : " (inativo)"}
            </option>)}
        </select>
      </label>
      <Field label="SKU no fornecedor" name="supplier_sku" required maxLength={80} defaultValue={linked?.supplier_sku} />
      <Field label="Custo unitário (R$)" name="unit_cost_cents" required maxLength={10} inputMode="decimal" defaultValue={decimal(linked?.unit_cost_cents)} />
      <Field label="Prazo de postagem (dias corridos)" name="dispatch_days" required type="number" min={0} max={365} defaultValue={linked?.dispatch_days} />
      <Field label="Margem-alvo (%)" name="target_margin_bps" required maxLength={6} inputMode="decimal" defaultValue={decimal(linked?.target_margin_bps)} />
      <div className="flex flex-wrap items-end gap-2">
        <Button type="submit" variant="outline" disabled={pending}>Salvar vínculo</Button>
        {linked && <Button type="submit" variant="outline" disabled={pending} name="remove" value="1" formNoValidate>Retirar vínculo</Button>}
      </div>
      {state.message && <p role={state.saved ? "status" : "alert"} className="text-sm sm:col-span-2">{state.message}</p>}
    </form>
  );
}
