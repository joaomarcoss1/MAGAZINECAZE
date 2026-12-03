import Link from "next/link";
import { notFound } from "next/navigation";
import { RefundForm } from "@/components/admin/refund-form";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { returnKinds, returnStates, type OrderReturn } from "@/lib/order-returns";
import { labelsEnabled } from "@/lib/shipping/label-provider";
import { createAdminClient } from "@/lib/supabase/server";
import { ManageReturnForm } from "./form";

type Row = OrderReturn & { orders: { number: string; status: string; payment_id: string | null; order_items: { type: string }[] } };

export default async function AdminReturns() {
  const user = await getCurrentUser();
  const allowed = canAccessArea(user, "pedidos");
  if (!isDemoMode && !allowed) notFound();
  const db = allowed ? createAdminClient() : null;
  const result = await db?.from("order_returns")
    .select("*,orders(number,status,payment_id,order_items(type))").order("requested_at", { ascending: false }).limit(100).returns<Row[]>();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Trocas, devoluções e cancelamentos</h1>
      {result?.error && <p role="alert">Não foi possível carregar as solicitações.</p>}
      {result?.data?.length === 0 && <p>Nenhuma solicitação.</p>}
      <ul className="space-y-3">
        {result?.data?.map((request) => (
          <li key={request.id} className="space-y-2 rounded-xl border border-areia-200 bg-white p-4">
            <Link href={"/admin/pedidos/" + request.order_id} className="font-semibold underline">{request.orders.number}</Link>
            <p>{returnKinds[request.kind]} · {request.orders.status === "refunded" ? "Reembolso confirmado" : returnStates[request.status]} · {formatDate(request.requested_at)}</p>
            {request.reason && <p className="whitespace-pre-wrap break-words text-sm">{request.reason}</p>}
            {request.return_code && <p className="text-sm">Código de postagem {request.return_code}</p>}
            {request.orders.status === "paid" && <>
              <ManageReturnForm request={request} reverseEnabled={labelsEnabled()} />
              {user?.role === "admin" && ((request.status === "received" && request.kind === "return") || (request.status === "approved" && request.kind === "cancel")) &&
                ((request.kind === "cancel" || request.orders.order_items.every((item) => item.type === "fisico")) && /^\d+$/.test(request.orders.payment_id ?? "")
                  ? <RefundForm orderId={request.order_id} requestKey={request.id} returnCaseId={request.id} />
                  : <p className="text-sm">Confira o pagamento e trate o reembolso pelo painel de pedidos.</p>)}
            </>}
          </li>
        ))}
      </ul>
    </div>
  );
}
