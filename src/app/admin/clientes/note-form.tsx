"use client";

import { useActionState, useState } from "react";
import { addCustomerNote } from "./actions";

export function CustomerNoteForm({ id }: { id: string }) {
  const [value, setValue] = useState("");
  const [state, action, pending] = useActionState(async (previous: { message?: string; success?: boolean }, form: FormData) => {
    const result = await addCustomerNote(id, previous, form);
    if (result.success) setValue("");
    return result;
  }, { message: "" });
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="customer-note" className="block text-sm font-semibold">Nova nota interna</label>
      <textarea id="customer-note" name="note" rows={3} required disabled={pending} maxLength={1000} value={value} onChange={(event) => setValue(event.target.value)}
        className="w-full rounded-xl border border-areia-200 p-3" />
      <button disabled={pending} className="rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Registrar nota</button>
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </form>
  );
}
