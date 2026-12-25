import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const pageSize = 50;
const sources: Record<string, string> = { carrinho: "Carrinho", checkout: "Checkout", produto: "Página de produto" };

export default async function AdminWaitlist({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const db = await createClient();
  if (!db) notFound();
  const page = Math.min(5000, Math.max(1, Number.parseInt((await searchParams).pagina ?? "1", 10) || 1));
  const { data, error } = await db.rpc("admin_launch_waitlist", { p_offset: (page - 1) * pageSize });
  if (error) throw new Error("Falha ao consultar a lista de aviso.");
  const rows = (data ?? []) as { email: string; source: string; created_at: string; notified_at: string | null; total: number }[];
  const total = rows[0]?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Avise-me</h1>
          <p className="text-sm text-ink-600">{total} {total === 1 ? "pessoa pediu" : "pessoas pediram"} aviso de abertura das compras.</p>
        </div>
        {total > 0 && <a href="/admin/avise-me/exportar" className="rounded-lg border border-areia-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-areia-100">Exportar CSV</a>}
      </div>
      {rows.length ? (
        <table className="w-full overflow-hidden rounded-xl bg-white text-sm ring-1 ring-areia-200">
          <thead className="bg-areia-100 text-left text-ink-700">
            <tr><th className="p-3">E-mail</th><th className="p-3">Origem</th><th className="p-3">Data</th><th className="p-3">Avisado</th></tr>
          </thead>
          <tbody className="divide-y divide-areia-200">
            {rows.slice(0, pageSize).map((row) => (
              <tr key={row.email}>
                <td className="break-all p-3">{row.email}</td>
                <td className="p-3">{sources[row.source] ?? row.source}</td>
                <td className="p-3">{formatDate(row.created_at)}</td>
                <td className="p-3">{row.notified_at ? formatDate(row.notified_at) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p>Ninguém se inscreveu ainda.</p>}
      <nav aria-label="Paginação" className="flex gap-4 text-sm">
        {page > 1 && <Link href={`/admin/avise-me?pagina=${page - 1}`}>Anterior</Link>}
        {rows.length > pageSize && <Link href={`/admin/avise-me?pagina=${page + 1}`}>Próxima</Link>}
      </nav>
    </div>
  );
}
