import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import type { CustomerInvoiceStatus } from "@/lib/fiscal/customer-invoices";
import { fiscalKinds } from "@/lib/fiscal/focus";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";

export default async function AccountInvoices() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta/notas");
  const db = createAdminClient();
  const result = await db?.rpc("customer_invoice_statuses", { p_user: user.id });
  const rows = Array.isArray(result?.data) ? result.data as CustomerInvoiceStatus[] : [];
  return (
    <div className="container-page max-w-3xl space-y-4 py-10">
      <Link href="/conta" className="underline">Voltar a Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Notas fiscais</h1>
      {result?.error ? <p role="alert">Não foi possível consultar as notas.</p> : rows.length === 0 && <p>Nenhuma nota disponível.</p>}
      <ul className="space-y-3">
        {rows.map((invoice) => (
          <li key={invoice.id} className="space-y-2 rounded-xl border border-areia-200 p-4">
            <p className="font-semibold">{fiscalKinds[invoice.kind]} {invoice.number}</p>
            <p className="text-sm">Pedido {invoice.order_number} · {formatDate(invoice.published_at)}</p>
            {invoice.cancelled && <p className="text-sm font-semibold">Cancelamento confirmado</p>}
            <p className="flex gap-4 text-sm font-semibold underline">
              <a href={"/api/conta/notas/" + invoice.id + "/pdf"}>Baixar PDF</a>
              <a href={"/api/conta/notas/" + invoice.id + "/xml"}>Baixar XML</a>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
