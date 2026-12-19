"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import { importAuthorizedNfe, publishInvoice } from "./actions";

export function PublishInvoiceForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(publishInvoice.bind(null, orderId), {});
  return (
    <form action={action} className="grid max-w-lg gap-4">
      <label className="text-sm font-medium">Modelo
        <select name="kind" className={inputClass}>
          <option value="nfe">NF-e</option><option value="nfse">NFS-e municipal</option><option value="nfsen">NFS-e Nacional</option>
        </select>
      </label>
      <Field label="Número fiscal" name="number" required maxLength={40} />
      <Field label="Arquivo PDF" name="pdf" type="file" accept=".pdf" required />
      <Field label="Arquivo XML" name="xml" type="file" accept=".xml" required />
      <label className="flex items-center gap-2 text-sm"><input name="confirm" type="checkbox" required /> Confirmei que os arquivos autorizados correspondem ao pedido.</label>
      <Button type="submit" variant="outline" disabled={pending}>Publicar nota fiscal</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}

export function ImportAuthorizedNfeForm({ orderId, documentId, number }: {
  orderId: string; documentId: string; number: string | null;
}) {
  const [state, action, pending] = useActionState(importAuthorizedNfe.bind(null, orderId, documentId), {});
  return (
    <form action={action} className="grid max-w-lg gap-3">
      <p className="font-semibold">NF-e autorizada{number && " " + number}</p>
      <label className="flex items-center gap-2 text-sm">
        <input name="confirm" type="checkbox" required /> Confirmo a publicação do DANFE e do XML no portal do cliente.
      </label>
      <Button type="submit" variant="outline" disabled={pending}>Importar e publicar NF-e</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
