"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { manageLabel } from "./actions";

export function LabelForm({ id, state }: { id: string; state: "new" | "unconfirmed" | "linked" }) {
  const [result, action, pending] = useActionState(manageLabel.bind(null, id), {});
  return (
    <div className="max-w-lg space-y-4">
      <form action={action} className="grid gap-4">
        <input type="hidden" name="state" value={state} />
        {state === "new" && (
          <>
            <Field label="Chave da NF-e" name="invoice" required inputMode="numeric" maxLength={44} pattern="[0-9]{44}" />
            <Field label="ID da agência" name="agency" inputMode="numeric" hint="Preencha quando o serviço exigir agência de postagem." />
          </>
        )}
        {state === "unconfirmed" && <Field label="Identificador da etiqueta" name="providerId" required maxLength={36} />}
        <Button type="submit" variant="outline" disabled={pending}>
          {state === "new" ? "Adicionar ao carrinho do Melhor Envio" : state === "unconfirmed" ? "Vincular etiqueta existente" : "Consultar, gerar ou imprimir"}
        </Button>
      </form>
      {state === "unconfirmed" && (
        <form action={action} className="grid gap-3">
          <input type="hidden" name="state" value={state} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="release" required /> Confirmei que o envio não foi criado no Melhor Envio</label>
          <Button type="submit" variant="outline" disabled={pending}>Liberar nova tentativa</Button>
        </form>
      )}
      {result.message && <p role="status">{result.message}</p>}
      {result.print && <a href={result.print} target="_blank" rel="noreferrer" className="font-semibold underline">Abrir impressão privada</a>}
    </div>
  );
}
