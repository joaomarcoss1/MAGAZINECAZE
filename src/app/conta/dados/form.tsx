"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { requestDeletion } from "./actions";

export function DeletionForm() {
  const [state, action, pending] = useActionState(requestDeletion, {});
  return (
    <form action={action} className="grid gap-3">
      <label className="flex items-center gap-2">
        <input type="checkbox" name="confirm" required /> Quero solicitar a exclusão da minha conta.
      </label>
      <Button type="submit" variant="outline" className="justify-self-start" disabled={pending}>Solicitar exclusão</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
