import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { csvCell } from "@/lib/csv";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const dates = z.object({ inicio: z.iso.date(), fim: z.iso.date() }).refine(({ inicio, fim }) => inicio <= fim);

export async function GET(request: Request) {
  if ((await getCurrentUser())?.role !== "admin") return new Response(null, { status: 403 });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const range = dates.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!range.success) return new Response("Informe um período válido.", { status: 422 });
  const { inicio, fim } = range.data;
  const from = inicio + "T00:00:00.000Z";
  const before = new Date(Date.parse(fim + "T00:00:00.000Z") + 86_400_000).toISOString();
  const last = await db.from("affiliate_commissions").select("id").gte("sale_at", from).lt("sale_at", before)
    .is("voided_at", null).order("id", { ascending: false }).limit(1).maybeSingle();
  if (last.error) return new Response(null, { status: 503 });
  const through = last.data?.id ?? 0;
  const encoder = new TextEncoder();
  let cursor = 0;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("\ufeffCódigo;E-mail do afiliado;Produto;Data UTC;Base em centavos;Comissão em pontos-base;Comissão em centavos;Registro\r\n"));
    },
    async pull(controller) {
      if (cursor >= through) return controller.close();
      const result = await db.rpc("affiliate_commission_report", {
        p_from: from, p_before: before, p_after: cursor, p_through: through,
      }).abortSignal(request.signal);
      if (result.error) return controller.error(new Error("Não foi possível concluir o relatório."));
      const rows = result.data ?? [];
      if (!rows.length) return controller.close();
      cursor = rows[rows.length - 1].id;
      controller.enqueue(encoder.encode(rows.map((row: {
        code: string; email: string | null; product: string; sale_at: string; base_cents: number;
        rate_bps: number; commission_cents: number; id: number;
      }) => [row.code, row.email, row.product, row.sale_at, row.base_cents, row.rate_bps, row.commission_cents, row.id]
        .map(csvCell).join(";")).join("\r\n") + "\r\n"));
    },
  });
  return new Response(body, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="comissoes-' + inicio + "-a-" + fim + '.csv"',
    "Cache-Control": "private, no-store",
  } });
}
