import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AffiliateForm } from "./form";

export default async function AdminAffiliates() {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const affiliates = await createAdminClient()?.from("affiliates").select("code,active").order("created_at", { ascending: false }).limit(50);

  const today = new Date();
  const month = new Date(today.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);
  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-3xl font-extrabold">Afiliados</h1>
      <AffiliateForm />
      <section className="space-y-3 rounded-xl border border-areia-200 bg-white p-5">
        <h2 className="text-xl font-bold">Relatório de comissões</h2>
        <p className="text-sm">Exporte as comissões de vendas pagas para conferência antes do repasse.</p>
        <form action="/api/admin/afiliados/relatorio" className="flex flex-wrap items-end gap-3">
          <Field type="date" name="inicio" label="Início (UTC)" defaultValue={month} required />
          <Field type="date" name="fim" label="Fim (UTC)" defaultValue={today.toISOString().slice(0, 10)} required />
          <Button type="submit" variant="outline">Baixar CSV de comissões</Button>
        </form>
      </section>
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
