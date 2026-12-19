import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { csvCell } from "@/lib/csv";
import { adminOrderFilters, orderFilterBounds } from "@/lib/orders/admin-filters";
import { readOrderSearchToken } from "@/lib/orders/admin-search-token";
import { filteredOrderQuery } from "@/lib/orders/store";
import { orderStatusLabel } from "@/lib/orders/types";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const batchSize = 500;
const columns = "id,number,created_at,status,payment_method,total_cents,subtotal_cents,discount_cents,shipping_cents,nome:customer->>name,email:customer->>email";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return new Response(null, { status: 403 });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });

  const params = new URL(request.url).searchParams;
  const filters = adminOrderFilters.parse(Object.fromEntries(params));
  const bounds = orderFilterBounds(filters.inicio, filters.fim);
  const search = filters.consulta ? readOrderSearchToken(user.id, filters.consulta) : null;
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!bounds.valid || (params.has("consulta") && !search)) {
    return new Response("Revise o período e refaça a busca antes de exportar.", { status: 422, headers });
  }

  const exportStarted = new Date().toISOString();
  let cursor: { timestamp: string; id: string } | null = null;
  let complete = false;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("\ufeffPedido;Criação UTC;Cliente;E-mail;Pagamento;Status;Subtotal (centavos);Desconto (centavos);Frete (centavos);Total (centavos)\r\n"));
    },
    async pull(controller) {
      if (complete) return controller.close();
      let query = filteredOrderQuery(db, columns, {
        status: filters.status, method: filters.metodo, from: bounds.from, before: bounds.before, search: search ?? undefined,
      }).lte("created_at", exportStarted).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(batchSize);
      if (cursor) {
        query = query.or("created_at.lt." + cursor.timestamp + ",and(created_at.eq." + cursor.timestamp + ",id.lt." + cursor.id + ")");
      }
      const data = await query.abortSignal(request.signal);
      if (data.error) return controller.error(new Error("Não foi possível concluir o CSV."));
      const rows = data.data ?? [];
      if (!rows.length) return controller.close();
      if (rows.length === batchSize) {
        const tail = rows[rows.length - 1];
        const timestamp = z.iso.datetime({ offset: true }).safeParse(tail.created_at);
        const id = z.uuid().safeParse(tail.id);
        if (!timestamp.success || !id.success) return controller.error(new Error("Não foi possível avançar no CSV."));
        cursor = { timestamp: timestamp.data, id: id.data };
      } else {
        complete = true;
      }
      const lines = rows.map((row) => [
        row.number, row.created_at, row.nome, row.email, row.payment_method === "pix" ? "Pix" : "Cartão",
        orderStatusLabel[row.status as keyof typeof orderStatusLabel] ?? row.status,
        row.subtotal_cents, row.discount_cents, row.shipping_cents, row.total_cents,
      ].map(csvCell).join(";"));
      controller.enqueue(encoder.encode(lines.join("\r\n") + "\r\n"));
    },
  });
  return new Response(stream, { headers: {
    ...headers,
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="pedidos-' + exportStarted.slice(0, 10) + '.csv"',
  } });
}
