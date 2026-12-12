import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { fiscalKinds, focusSettings, type FiscalEnvironment, type FiscalKind } from "@/lib/fiscal/focus";
import { createAdminClient } from "@/lib/supabase/server";
import { FiscalCancelForm } from "./cancel-form";
import { FiscalForm } from "./form";

const states = {
  queued: "Na fila", processing: "Em processamento", authorized: "Autorizado",
  rejected: "Rejeitado", review: "Revisão necessária", blocked: "Bloqueado após reembolso", cancelled: "Cancelado no provedor",
};
const cancelStates = {
  queued: "Cancelamento na fila", checking: "Verificando cancelamento", rejected: "Cancelamento recusado",
  review: "Cancelamento exige conferência", cancelled: "Cancelamento confirmado",
};
type Row = {
  order_id: string;
  status: "paid" | "refund_review";
  orders: { number: string };
  fiscal_documents: { id: string; kind: FiscalKind; environment: FiscalEnvironment; status: keyof typeof states; provider_number: string | null; cancel_status: keyof typeof cancelStates | null }[];
};

export default async function FiscalAdmin() {
  const user = await getCurrentUser();
  const allowed = canAccessArea(user, "fiscal");
  if (!isDemoMode && !allowed) notFound();
  const db = allowed ? createAdminClient() : null;
  const environment = focusSettings()?.environment;
  const result = await db?.from("fiscal_cases")
    .select("order_id,status,orders(number),fiscal_documents(id,kind,environment,status,provider_number,cancel_status)")
    .order("created_at", { ascending: false }).limit(100).returns<Row[]>();

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Fiscal</h1>
      {allowed && (
        <div className="flex flex-wrap gap-4 font-semibold text-brand-700">
          <Link prefetch={false} href="/admin/fiscal/relatorios" className="underline">Relatório de vendas</Link>
          <a href="/api/admin/fiscal/catalogo" className="underline">Exportar catálogo para revisão fiscal</a>
        </div>
      )}
      <p className="text-sm text-ink-600">Revise os pedidos pagos, os reembolsos e o processamento fiscal na Focus NFe.</p>
      <p className="text-sm">{environment === "production" ? "Emissão com validade fiscal habilitada." :
        environment === "sandbox" ? "Ambiente de homologação ativo. Use dados de teste." : "Integração fiscal indisponível."}</p>
      {result?.error && <p role="alert">Não foi possível consultar a fila fiscal.</p>}
      {result?.data?.length === 0 && <p>Nenhum pedido na fila fiscal.</p>}
      <ul className="space-y-3">
        {result?.data?.map((row) => (
          <li key={row.order_id} className="space-y-2 rounded-xl border border-areia-200 bg-white p-4">
            <Link className="font-semibold underline" href={"/admin/fiscal/" + row.order_id}>{row.orders.number}</Link>
            {row.status === "refund_review" && <p className="text-sm font-semibold">Reembolso registrado. Revisar o tratamento fiscal.</p>}
            <ul className="space-y-1 text-sm">
              {row.fiscal_documents.map((doc) => (
                <li key={doc.id} className="space-y-1">
                  <p>{fiscalKinds[doc.kind]} · {doc.environment === "production" ? "Produção" : "Homologação"} · {states[doc.status]}{doc.provider_number && " · " + doc.provider_number}</p>
                  {doc.cancel_status && <p className="font-medium">{cancelStates[doc.cancel_status]}</p>}
                  {environment === doc.environment && doc.status === "authorized" && (!doc.cancel_status || doc.cancel_status === "rejected") &&
                    (environment === "sandbox" || (row.status === "refund_review" && doc.kind === "nfe")) &&
                    <FiscalCancelForm documentId={doc.id} environment={environment} />}
                </li>
              ))}
            </ul>
            {row.status === "paid" && environment && <FiscalForm orderId={row.order_id} environment={environment} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
