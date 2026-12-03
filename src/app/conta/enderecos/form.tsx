"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import type { SavedAddress } from "@/lib/account/addresses";
import { manageAddress } from "./actions";

export function AddressForm({ address }: { address?: SavedAddress }) {
  const [state, action, pending] = useActionState(manageAddress, { message: "" });
  return (
    <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      {address && <input type="hidden" name="id" value={address.id} />}
      <Field name="label" label="Nome do endereço" defaultValue={address?.label} maxLength={60} required />
      <Field name="cep" label="CEP" defaultValue={address?.cep} inputMode="numeric" autoComplete="postal-code" maxLength={9} required />
      <Field name="street" label="Rua" defaultValue={address?.street} maxLength={120} required />
      <Field name="number" label="Número" defaultValue={address?.number} maxLength={30} required />
      <Field name="complement" label="Complemento" defaultValue={address?.complement} maxLength={80} />
      <Field name="district" label="Bairro" defaultValue={address?.district} maxLength={80} required />
      <Field name="city" label="Cidade" defaultValue={address?.city} maxLength={100} required />
      <Field name="state" label="UF" defaultValue={address?.state} maxLength={2} required />
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>{address ? "Salvar alterações" : "Salvar endereço"}</Button>
        {address && <Button name="intent" value="remove" variant="outline" type="submit" formNoValidate disabled={pending}>Excluir endereço</Button>}
        {state.message && <p role="status" className="text-sm">{state.message}</p>}
      </div>
    </form>
  );
}
