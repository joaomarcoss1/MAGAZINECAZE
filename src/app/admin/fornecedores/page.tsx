import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import type { Supplier } from "@/lib/suppliers";
import { createAdminClient } from "@/lib/supabase/server";
import { SupplierForm } from "./supplier-form";

export default async function SuppliersPage() {
  const user = await getCurrentUser();
  if (!isDemoMode && user?.role !== "admin") notFound();
  const result = user?.role === "admin"
    ? await createAdminClient()?.from("suppliers").select("id,name,dispatch_channel,order_email,active").order("name").returns<Supplier[]>()
    : null;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Fornecedores</h1>
      <Link href="/admin/repasses" className="inline-block text-sm font-semibold text-brand-700 underline">Acompanhar repasses e atrasos</Link>
      <p className="text-sm text-ink-600">Cadastre os fornecedores de dropshipping aqui. Para definir o custo, o prazo e a margem, abra o cadastro de um produto físico.</p>
      {result?.error && <p role="alert">Não foi possível carregar os fornecedores.</p>}
      {result?.data && (
        <>
          <SupplierForm />
          {result.data.map((supplier) => <SupplierForm key={supplier.id} supplier={supplier} />)}
        </>
      )}
    </div>
  );
}
