import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { savedAddressColumns } from "@/lib/account/addresses";
import { createClient } from "@/lib/supabase/server";
import { AddressForm } from "./form";

export const metadata: Metadata = { title: "Meus endereços", robots: { index: false } };

export default async function AddressesPage() {
  const db = await createClient();
  const auth = await db?.auth.getUser();
  if (!db || !auth?.data.user) redirect("/entrar?next=/conta/enderecos");
  const result = await db.from("customer_addresses").select(savedAddressColumns).order("created_at", { ascending: false });

  return (
    <div className="container-page max-w-3xl space-y-5 py-10">
      <Link href="/conta" className="text-sm font-semibold underline">Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Meus endereços</h1>
      {result.error ? <p role="alert">Não foi possível consultar os endereços.</p> : result.data.map((address) => (
        <details key={address.id} className="rounded-xl border border-areia-200 bg-white p-5">
          <summary className="cursor-pointer font-semibold">{address.label} · {address.street}, {address.number}</summary>
          <AddressForm address={address} />
        </details>
      ))}
      <section className="rounded-xl border border-areia-200 bg-white p-5">
        <h2 className="text-lg font-bold">Adicionar endereço</h2>
        <AddressForm />
      </section>
    </div>
  );
}
