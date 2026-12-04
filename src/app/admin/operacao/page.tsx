import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { operationalQueues, operationalSnapshot } from "@/lib/operations/snapshot";
import { createClient } from "@/lib/supabase/server";

const count = (n: number) => n.toLocaleString("pt-BR");
const age = (seconds: number | null) => seconds === null ? "—" : seconds < 60 ? seconds + " s"
  : seconds < 3600 ? Math.floor(seconds / 60) + " min" : Math.floor(seconds / 3600) + " h";

export default async function OperationsPage() {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const db = await createClient();
  if (!db) notFound();
  const result = await db.rpc("operational_status");
  const parsed = operationalSnapshot.safeParse(result.data);

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Operação da loja</h1>
      {result.error || !parsed.success ? <p role="alert">Não foi possível consultar a operação agora.</p> : (
        <>
          <p className="text-sm text-ink-600">
            Consultado em <time dateTime={parsed.data.measured_at}>{new Date(parsed.data.measured_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</time>
          </p>
          <div className="overflow-x-auto rounded-xl border border-areia-200 bg-white">
            <table aria-label="Filas e repasses" className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-areia-100">
                <tr>
                  <th scope="col" className="px-4 py-3">Processo</th>
                  <th scope="col" className="px-4 py-3">Pendências disponíveis</th>
                  <th scope="col" className="px-4 py-3">Maior espera</th>
                  <th scope="col" className="px-4 py-3">Exigem revisão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-areia-200">
                {parsed.data.queues.map((row) => (
                  <tr key={row.name}>
                    <th scope="row" className="px-4 py-3">{operationalQueues[row.name]}</th>
                    <td className="px-4 py-3 tabular-nums">{count(row.ready)}</td>
                    <td className="px-4 py-3 tabular-nums">{age(row.oldest_seconds)}</td>
                    <td className="px-4 py-3 tabular-nums">{row.attention === null ? "—" : count(row.attention)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-areia-200 bg-white p-4">
            <p className="text-2xl font-extrabold">{count(parsed.data.paid_without_published_invoice)}</p>
            <p className="text-sm">Pedidos pagos há mais de 24 h e até 30 dias sem nota disponível na loja.</p>
          </div>
        </>
      )}
    </div>
  );
}
