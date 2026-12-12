import { z } from "zod";
import writeXlsxFile from "write-excel-file/node";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { createAdminClient } from "@/lib/supabase/server";
import { supplierOrderFields, type SupplierOrderItem } from "@/lib/supplier-orders";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!canAccessArea(await getCurrentUser(), "pedidos")) return new Response(null, { status: 403 });
  const id = z.string().regex(/^[1-9]\d{0,15}$/).safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const item = await db.from("supplier_order_items").select("*").eq("order_item_id", id.data)
    .eq("channel", "spreadsheet").maybeSingle<SupplierOrderItem>();
  if (item.error) return new Response(null, { status: 503 });
  if (!item.data) return new Response(null, { status: 404 });
  const order = await getOrder(item.data.order_id);
  if (order?.status !== "paid" || !order.shippingAddress) return new Response(null, { status: 404 });

  const fields = supplierOrderFields(order, item.data);
  const file = await writeXlsxFile([fields.map(([title]) => title), fields.map(([, value]) => value)]).toBuffer();
  return new Response(new Uint8Array(file), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="repasse-' + id.data + '.xlsx"',
    "Cache-Control": "private, no-store",
  } });
}
