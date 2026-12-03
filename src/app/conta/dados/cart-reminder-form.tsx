"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveCartReminder, saveCartWhatsApp } from "./cart-reminder-action";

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

export function CartWhatsAppForm({ enabled, removable, lastDigits }: { enabled: boolean; removable: boolean; lastDigits?: string }) {
  const [message, action, pending] = useActionState(saveCartWhatsApp, "");
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-start gap-2">
        <input type="checkbox" name="cartWhatsApp" defaultChecked={enabled} disabled={!lastDigits && !enabled} className="mt-1" />
        <span>
          Receber por WhatsApp até dois lembretes de cada carrinho, após 1 e 24 horas sem concluir a compra.
          {lastDigits && <span className="block text-sm">Número terminado em {lastDigits}, usado na última compra em que você autorizou mensagens.</span>}
        </span>
      </label>
      {!lastDigits && !enabled && <p className="text-sm">Para ativar, é preciso ter uma compra paga em que você autorizou mensagens por WhatsApp.</p>}
      <Button type="submit" variant="outline" disabled={pending || (!lastDigits && !removable)}>Salvar WhatsApp</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
