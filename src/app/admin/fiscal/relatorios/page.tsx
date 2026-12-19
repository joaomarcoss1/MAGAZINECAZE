import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format";
import { inputClass } from "@/components/ui/input";

type SalesReport = {
  totals: { payments: number; gross: number; refunded: number; partial_refunded: number; ticket: number };
  checkout: { ordered: number; converted: number };
  daily: { day: string; payments: number; gross: number; refunded: number; partial_refunded: number }[];
  categories: { category: string; revenue: number }[];
  products: { title: string; units: number; revenue: number; units_with_cost: number | null; known_margin: number | null }[];
  coupons: { code: string; payments: number; discounts: number }[];
};

const dayMs = 86_400_000;

export default async function SalesReportPage({ searchParams }: {
  searchParams: Promise<{ inicio?: string; fim?: string }>;
}) {
  if (!canAccessArea(await getCurrentUser(), "fiscal")) notFound();
  const db = await createClient();
  if (!db) notFound();

  const params = await searchParams;
  const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const start = params.inicio ?? new Date(Date.parse(localDay) - 29 * dayMs).toISOString().slice(0, 10);
  const end = params.fim ?? localDay;
  const valid = z.iso.date().safeParse(start).success && z.iso.date().safeParse(end).success
    && end >= start && Date.parse(end) - Date.parse(start) <= 365 * dayMs;
  const bounds = { p_from: start, p_to: end };
  const [result, campaigns, conversion] = valid ? await Promise.all([
    db.rpc("admin_sales_report", bounds),
    db.rpc("admin_campaign_report", bounds),
    db.rpc("admin_visit_conversion", bounds),
  ]) : [null, null, null];
  if (result?.error || campaigns?.error || conversion?.error) throw new Error("Falha ao consultar os relatórios.");
  const funnel = conversion?.data as {
    visits: number; with_view_item: number; with_add_to_cart: number; with_begin_checkout: number; with_order: number; with_payment: number;
  } | undefined;
  const campaignRows = (campaigns?.data ?? []) as {
    source: string; medium: string | null; name: string | null; payments: number; gross: number;
  }[];
  const report = result?.data as SalesReport | undefined;
  const count = (n: number) => n.toLocaleString("pt-BR");
  const date = (day: string) => day.split("-").reverse().join("/");
  const percent = (numerator: number, denominator: number) => denominator
    ? (numerator / denominator).toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 })
    : "—";
  const paidRate = report ? percent(report.checkout.converted, report.checkout.ordered) : "—";

  return (
    <div className="space-y-6">
      <Link href="/admin/fiscal" className="text-sm font-semibold underline">Voltar ao fiscal</Link>
      <h1 className="text-3xl font-extrabold">Relatório de vendas</h1>
      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-areia-200 bg-white p-4">
        <label className="text-sm font-semibold">Data inicial<input className={inputClass} type="date" name="inicio" defaultValue={start} required /></label>
        <label className="text-sm font-semibold">Data final<input className={inputClass} type="date" name="fim" defaultValue={end} required /></label>
        <button type="submit" className="rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white">Aplicar período</button>
      </form>
      {!valid && <p role="alert">Informe um período válido de até 366 dias.</p>}
      {report && (
        <>
          <p className="text-sm text-ink-600">Datas em São Paulo. Os reembolsos aparecem na data do pagamento original. O ticket médio considera os pagamentos aprovados, inclusive os que depois foram reembolsados.</p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Valor pago", formatBRL(report.totals.gross)],
              ["Reembolsos integrais", formatBRL(report.totals.refunded)],
              ["Reembolsos parciais", formatBRL(report.totals.partial_refunded)],
              ["Saldo após reembolsos", formatBRL(report.totals.gross - report.totals.refunded - report.totals.partial_refunded)],
              ["Pagamentos aprovados", count(report.totals.payments)],
              ["Ticket médio", formatBRL(report.totals.ticket)],
              ["Pedidos criados que foram pagos", paidRate],
            ].map(([label, value]) => (
              <div className="rounded-xl border border-areia-200 bg-white p-4" key={label}>
                <dt className="text-sm font-semibold">{label}</dt>
                <dd className="text-xl font-extrabold">{value}</dd>
              </div>
            ))}
          </dl>
          {funnel && (
            <section className="space-y-2 rounded-xl border border-areia-200 bg-white p-4">
              <h2 className="text-xl font-extrabold">Conversão de visitas em compras</h2>
              <p className="text-sm text-ink-600">Só entram visitas com consentimento para métricas. Cada navegador conta uma vez por bloco de 30 minutos. As compras são atribuídas ao período em que a visita começou.</p>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Visitas medidas", count(funnel.visits)],
                  ["Visitas com visualização de produto", count(funnel.with_view_item)],
                  ["Visitas com adição ao carrinho", count(funnel.with_add_to_cart)],
                  ["Visitas com início do checkout", count(funnel.with_begin_checkout)],
                  ["Visitas com pedido", count(funnel.with_order)],
                  ["Visitas com pagamento", count(funnel.with_payment)],
                  ["Conversão de visita em pagamento", percent(funnel.with_payment, funnel.visits)],
                ].map(([label, value]) => (
                  <div key={label}><dt className="text-sm">{label}</dt><dd className="text-lg font-extrabold">{value}</dd></div>
                ))}
              </dl>
            </section>
          )}
          <ReportTable title="Pagamentos por dia" headers={["Dia", "Pagamentos", "Valor pago", "Reembolso integral", "Reembolso parcial"]}
            rows={report.daily.map((row) => [date(row.day), count(row.payments), formatBRL(row.gross), formatBRL(row.refunded), formatBRL(row.partial_refunded)])} />
          <p className="text-sm text-ink-600">As vendas por categoria e produto rateiam descontos e usam pedidos pagos sem reembolso integral. Os reembolsos parciais entram no saldo geral. A apuração por item considera os valores anteriores a esses reembolsos, a categoria atual e os custos registrados no repasse ao fornecedor.</p>
          <ReportTable title="Vendas por categoria" headers={["Categoria", "Valor dos itens"]}
            rows={report.categories.map((row) => [row.category, formatBRL(row.revenue)])} />
          <ReportTable title="Até 50 produtos por valor dos itens" headers={["Produto", "Unidades", "Valor dos itens", "Unidades com custo", "Margem sobre custo registrado"]}
            rows={report.products.map((row) => [row.title, count(row.units), formatBRL(row.revenue),
              count(row.units_with_cost ?? 0), row.known_margin === null ? "—" : formatBRL(row.known_margin)])} />
          <ReportTable title="Cupons em pedidos pagos" headers={["Cupom", "Uso", "Descontos do pedido"]}
            rows={report.coupons.map((row) => [row.code, count(row.payments), formatBRL(row.discounts)])} />
          <ReportTable title="Até 100 campanhas UTM em pedidos pagos" headers={["Origem", "Meio", "Campanha", "Pedidos", "Valor pago"]}
            rows={campaignRows.map((row) => [row.source, row.medium ?? "—", row.name ?? "—", count(row.payments), formatBRL(row.gross)])} />
        </>
      )}
    </div>
  );
}

function ReportTable({ title, headers, rows }: { title: string; headers: string[]; rows: string[][] }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-areia-200 bg-white">
          <table className="w-full text-left text-sm" aria-label={title}>
            <thead className="bg-areia-100"><tr>{headers.map((header) => <th className="px-3 py-2" key={header} scope="col">{header}</th>)}</tr></thead>
            <tbody className="divide-y divide-areia-200">
              {rows.map((row, index) => (
                <tr key={index}>{row.map((cell, column) => <td className="px-3 py-2" key={column}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm">Sem dados no período.</p>}
    </section>
  );
}
