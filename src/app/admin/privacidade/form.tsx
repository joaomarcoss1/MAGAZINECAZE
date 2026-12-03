"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { approveDeletion } from "./actions";

export function PrivacyReviewForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(approveDeletion.bind(null, id), {});
  return (
    <form action={action} className="space-y-2">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="confirm" required /> Revisei a retenção obrigatória e autorizo a exclusão.
      </label>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>Concluir exclusão</Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
