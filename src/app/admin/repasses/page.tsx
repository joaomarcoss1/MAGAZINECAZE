import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";
import { dispatchChannels } from "@/lib/suppliers";
import { supplierItemLabels, type SupplierOrderItem } from "@/lib/supplier-orders";
import { SupplierItemForm } from "./item-form";

export default async function Dispatches({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const user = await getCurrentUser();
  const allowed = canAccessArea(user, "pedidos");
  if (!isDemoMode && !allowed) notFound();
  const db = allowed ? createAdminClient() : null;
  const now = new Date().toISOString();
  const { filtro } = await searchParams;
  const items = db?.from("supplier_order_items")
    .select("order_item_id,order_id,supplier_name,channel,supplier_sku,variant_sku,quantity,due_at,status,tracking_code,attempts,orders!inner(number)")
    .eq("orders.status", "paid");
  if (filtro === "atrasos") items?.in("status", ["pending", "forwarded"]).lt("due_at", now);
  else if (filtro === "andamento") items?.in("status", ["shipped", "delivered"]);
  else items?.in("status", ["pending", "forwarded"]);

  const [result, overdue] = await Promise.all([
    items?.order("due_at").limit(100).returns<(SupplierOrderItem & { orders: { number: string } })[]>(),
    db?.from("supplier_order_items").select("order_item_id,orders!inner(status)", { count: "exact", head: true })
      .eq("orders.status", "paid").in("status", ["pending", "forwarded"]).lt("due_at", now),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Repasses de dropshipping</h1>
      {Boolean(overdue?.count) && <p role="status" className="rounded-lg bg-caja-100 p-3">
        {overdue?.count} {overdue?.count === 1 ? "item com postagem atrasada" : "itens com postagem atrasada"}.
      </p>}
      {result?.error || overdue?.error ? <p role="alert">Não foi possível carregar os repasses.</p> : result?.data && (
        <>
          <nav aria-label="Filtros de repasse" className="flex flex-wrap gap-4 text-sm font-semibold underline">
            <Link href="/admin/repasses">Aguardando postagem</Link>
            <Link href="?filtro=atrasos">Atrasos</Link>
            <Link href="?filtro=andamento">Postados e entregues</Link>
          </nav>
          {result.data.length === 0 && <p>Nenhum item neste filtro.</p>}
          <ul className="space-y-3">
            {result.data.map((item) => (
              <li key={item.order_item_id} className="rounded-xl border border-areia-200 bg-white p-4">
                <Link href={"/admin/pedidos/" + item.order_id} className="font-semibold underline">{item.orders.number}</Link>
                <p>{item.supplier_name} · {dispatchChannels[item.channel]} · {item.supplier_sku} × {item.quantity}</p>
                {item.variant_sku && <p className="text-sm">Variação {item.variant_sku}</p>}
                <p className="text-sm">{supplierItemLabels[item.status]} · Prazo {formatDate(item.due_at)}{item.tracking_code && " · " + item.tracking_code}</p>
                {item.status === "pending" && item.channel === "spreadsheet" && (
                  <a className="text-sm underline" href={"/api/admin/repasses/" + item.order_item_id + "/planilha"}>Baixar planilha do item</a>
                )}
                {item.status === "pending" && item.channel === "email" && item.attempts > 0 && <p className="text-sm">Tentativas automáticas {item.attempts}</p>}
                {item.status !== "delivered" && <SupplierItemForm id={item.order_item_id} status={item.status} />}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
