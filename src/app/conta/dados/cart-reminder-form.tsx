"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveCartReminder } from "./cart-reminder-action";

export function CartReminderForm({ enabled }: { enabled: boolean }) {
  const [message, action, pending] = useActionState(saveCartReminder, "");
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-start gap-2">
        <input type="checkbox" name="cartEmail" defaultChecked={enabled} className="mt-1" />
        Receber por e-mail até dois lembretes de cada carrinho, após 1 e 24 horas sem concluir a compra.
      </label>
      <Button type="submit" variant="outline" disabled={pending}>Salvar lembretes</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
