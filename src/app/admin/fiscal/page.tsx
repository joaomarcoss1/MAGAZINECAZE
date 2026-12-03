import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { fiscalKinds, focusSandboxSettings, type FiscalKind } from "@/lib/fiscal/focus";
import { createAdminClient } from "@/lib/supabase/server";
import { FiscalForm } from "./form";

const states = {
  queued: "Na fila", processing: "Em processamento", authorized: "Autorizado em homologação",
  rejected: "Rejeitado", review: "Revisão necessária", blocked: "Bloqueado após reembolso", cancelled: "Cancelado no provedor",
};
type Row = {
  order_id: string;
  status: "paid" | "refund_review";
  orders: { number: string };
  fiscal_documents: { id: string; kind: FiscalKind; status: keyof typeof states; provider_number: string | null }[];
};

export default async function FiscalAdmin() {
  const user = await getCurrentUser();
  const allowed = canAccessArea(user, "fiscal");
  if (!isDemoMode && !allowed) notFound();
  const db = allowed ? createAdminClient() : null;
  const result = await db?.from("fiscal_cases")
    .select("order_id,status,orders(number),fiscal_documents(id,kind,status,provider_number)")
    .order("created_at", { ascending: false }).limit(100).returns<Row[]>();

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Fiscal</h1>
      {allowed && <Link href="/admin/fiscal/relatorios" className="inline-block font-semibold text-brand-700 underline">Relatório de vendas</Link>}
      <p className="text-sm text-ink-600">Revise os pedidos pagos, os reembolsos e o processamento na homologação da Focus NFe.</p>
      {!focusSandboxSettings() && <p className="text-sm">Configure as credenciais de homologação para enfileirar documentos de teste.</p>}
      {result?.error && <p role="alert">Não foi possível consultar a fila fiscal.</p>}
      {result?.data?.length === 0 && <p>Nenhum pedido na fila fiscal.</p>}
      <ul className="space-y-3">
        {result?.data?.map((row) => (
          <li key={row.order_id} className="space-y-2 rounded-xl border border-areia-200 bg-white p-4">
            <Link className="font-semibold underline" href={"/admin/fiscal/" + row.order_id}>{row.orders.number}</Link>
            {row.status === "refund_review" && <p className="text-sm font-semibold">Reembolso registrado. Revisar o tratamento fiscal.</p>}
            <ul className="space-y-1 text-sm">
              {row.fiscal_documents.map((doc) => <li key={doc.id}>{fiscalKinds[doc.kind]} · {states[doc.status]}{doc.provider_number && " · " + doc.provider_number}</li>)}
            </ul>
            {row.status === "paid" && focusSandboxSettings() && <FiscalForm orderId={row.order_id} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
