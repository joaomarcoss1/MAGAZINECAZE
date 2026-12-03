import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { AffiliateForm } from "./form";

export default async function AdminAffiliates() {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const affiliates = await createAdminClient()?.from("affiliates").select("code,active").order("created_at", { ascending: false }).limit(50);

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-3xl font-extrabold">Afiliados</h1>
      <AffiliateForm />
      {affiliates?.error && <p role="alert">Não foi possível consultar os afiliados recentes.</p>}
      {Boolean(affiliates?.data?.length) && (
        <ul className="divide-y divide-areia-200 rounded-xl border border-areia-200 bg-white">
          {affiliates?.data?.map(({ code, active }) => (
            <li key={code} className="flex justify-between gap-3 px-5 py-3">
              <strong>{code}</strong><span>{active ? "Ativo" : "Inativo"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
