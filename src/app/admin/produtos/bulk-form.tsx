"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { Category } from "@/lib/catalog/types";
import { adminProductStatus } from "@/lib/catalog/admin-query";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import { bulkEditProducts } from "./lote";

export function BulkProductForm({ children, categories }: { children: ReactNode; categories: Category[] }) {
  const [message, action, pending] = useActionState(bulkEditProducts, "");
  const [field, setField] = useState("price");

  return (
    <form action={action}>
      <fieldset disabled={pending} className="mb-3 flex flex-wrap items-end gap-3 rounded-xl border border-areia-200 bg-white p-4">
        <legend className="px-1 font-semibold">Edição em lote</legend>
        <Button type="button" size="sm" variant="outline" onClick={(event) => {
          event.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="produto"]').forEach((input) => { input.checked = true; });
        }}>Selecionar página</Button>
        <div>
          <label htmlFor="bulk-field" className="block text-sm font-medium">Alterar</label>
          <select id="bulk-field" name="alteracao" className={inputClass} value={field} onChange={(event) => setField(event.target.value)}>
            <option value="price">Preço base</option><option value="status">Situação</option><option value="category">Categoria</option>
          </select>
        </div>
        {field === "price" && <Field name="price" label="Novo preço base (R$)" inputMode="decimal" placeholder="49,90" required />}
        {field === "status" && <div>
          <label htmlFor="bulk-status" className="block text-sm font-medium">Nova situação</label>
          <select id="bulk-status" name="status" className={inputClass}>
            {Object.entries(adminProductStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>}
        {field === "category" && <div>
          <label htmlFor="bulk-cat" className="block text-sm font-medium">Nova categoria</label>
          <select id="bulk-cat" name="category" className={inputClass} required>
            <option value="">Selecione</option>
            {categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
          </select>
        </div>}
        <Button type="submit">Aplicar aos selecionados</Button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </fieldset>
      {children}
    </form>
  );
}
