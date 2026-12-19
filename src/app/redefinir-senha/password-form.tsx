"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { updatePassword } from "./actions";

export function PasswordForm() {
  const [error, action, pending] = useActionState(updatePassword, "");
  return (
    <form action={action} className="space-y-4">
      <Field name="password" type="password" label="Nova senha" minLength={8} maxLength={72} autoComplete="new-password" required />
      <Field name="confirm" type="password" label="Confirmar nova senha" minLength={8} maxLength={72} autoComplete="new-password" required />
      {error && <p role="alert" className="text-sm text-coral-600">{error}</p>}
      <Button type="submit" variant="buy" disabled={pending}>Salvar nova senha</Button>
    </form>
  );
}
