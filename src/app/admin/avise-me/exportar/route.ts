import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Aspas e apóstrofo inicial impedem que planilhas tratem o e-mail como fórmula. */
function csvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? "'" + value : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV da lista de aviso, para importar na ferramenta de e-mail no dia da abertura. */
export async function GET() {
  if ((await getCurrentUser())?.role !== "admin") return new Response(null, { status: 404 });
  const db = await createClient();
  if (!db) return new Response(null, { status: 503 });
  const lines = ["email,origem,data"];
  for (let offset = 0; offset < 250000; offset += 50) {
    const { data, error } = await db.rpc("admin_launch_waitlist", { p_offset: offset });
    if (error) return new Response("Falha ao exportar.", { status: 503 });
    const rows = (data ?? []) as { email: string; source: string; created_at: string }[];
    for (const row of rows.slice(0, 50)) lines.push(`${csvCell(row.email)},${row.source},${row.created_at}`);
    if (rows.length <= 50) break;
  }
  return new Response(lines.join("\n") + "\n", { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="avise-me.csv"',
    "Cache-Control": "no-store",
  } });
}
