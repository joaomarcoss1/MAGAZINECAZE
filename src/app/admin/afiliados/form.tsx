"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import { saveAffiliate } from "./actions";

export function AffiliateForm() {
  const [message, action, pending] = useActionState(saveAffiliate, "");
  return (
    <form action={action} className="space-y-4 rounded-xl border border-areia-200 bg-white p-5">
      <Field name="email" type="email" label="E-mail confirmado da conta" required />
      <Field name="code" label="Código do afiliado" minLength={3} maxLength={32} required />
      <div>
        <label htmlFor="affiliate-status" className="block text-sm font-semibold">Situação do afiliado</label>
        <select id="affiliate-status" name="active" className={inputClass} defaultValue="no">
          <option value="no">Inativo</option>
          <option value="yes">Ativo</option>
        </select>
      </div>
      <Button type="submit" disabled={pending}>Salvar afiliado</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
