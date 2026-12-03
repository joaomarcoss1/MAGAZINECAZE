import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AdminCustomerPagination, customerPage, customerPageSize } from "./pagination";

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const db = await createClient();
  if (!db) notFound();
  const page = customerPage((await searchParams).pagina);
  const { data, error } = await db.rpc("admin_customer_directory", { p_offset: (page - 1) * customerPageSize });
  if (error) throw new Error("Falha ao consultar os clientes.");
  const customers = data.slice(0, customerPageSize) as {
    id: string; full_name: string | null; email: string | null; created_at: string;
  }[];

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Clientes</h1>
      {customers.length ? (
        <ul className="divide-y divide-areia-200 rounded-xl border border-areia-200 bg-white">
          {customers.map((customer) => (
            <li key={customer.id}>
              <Link href={"/admin/clientes/" + customer.id} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-areia-50">
                <div className="min-w-0">
                  <p className="font-semibold">{customer.full_name || "Cadastro sem nome"}</p>
                  <p className="break-all text-sm text-ink-600">{customer.email}</p>
                </div>
                <time className="text-sm text-ink-600" dateTime={customer.created_at}>{formatDate(customer.created_at)}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p>Nenhum cadastro nesta página.</p>}
      <AdminCustomerPagination href="/admin/clientes" page={page} next={data.length > customerPageSize} />
    </div>
  );
}
