import { metric } from "@vercel/functions";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { csvCell, type CsvCell } from "@/lib/csv";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const fields = "id,slug,title,type,status,sku,ncm";
const headers = { "Cache-Control": "private, no-store" };
type Product = { id: string; slug: string; title: string; type: string; status: string; sku: string | null; ncm: string | null };
type Variant = { id: string; sku: string; options: Record<string, unknown>; products: Product };

async function readPages<T extends { id: string }>(
  fetchPage: (after: string | null) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = [];
  let after: string | null = null;
  for (;;) {
    const { data, error } = await fetchPage(after);
    if (error || !data) throw new Error("Catálogo indisponível.");
    if (data.length === 0) return rows;
    rows.push(...data);
    after = data[data.length - 1].id;
  }
}

function catalogRow(p: Product, v?: Variant): CsvCell[] {
  const options = v && Object.entries(v.options).map(([key, value]) => key + ": " + String(value)).join(" / ");
  return [
    p.id, p.slug, p.title, p.type, p.status, p.sku, v?.sku ?? null, options ?? null, p.ncm,
    null, null, null, null, null, null,
  ];
}

export async function GET(request: Request) {
  if (!canAccessArea(await getCurrentUser(), "fiscal")) return new Response(null, { status: 403, headers });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503, headers });

  const start = performance.now();
  try {
    const [products, variants] = await Promise.all([
      readPages<Product>((after) => {
        const query = db.from("products").select(fields).order("id").limit(500).abortSignal(request.signal);
        return (after ? query.gt("id", after) : query).returns<Product[]>();
      }),
      readPages<Variant>((after) => {
        const query = db.from("product_variants").select("id,sku,options,products!inner(" + fields + ")")
          .order("id").limit(500).abortSignal(request.signal);
        return (after ? query.gt("id", after) : query).returns<Variant[]>();
      }),
    ]);
    const rows = [
      ["Produto ID", "Slug", "Produto", "Tipo", "Status", "SKU produto", "SKU variação", "Opções", "NCM cadastrado",
        "Operação e UF", "Modelo fiscal", "NCM revisado", "CFOP", "Código de serviço", "Observações"],
      ...products.map((p) => catalogRow(p)),
      ...variants.map((v) => catalogRow(v.products, v)),
    ];
    const csv = "\ufeff" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
    metric("fiscal.catalog_export_ms", performance.now() - start, { outcome: "success" });
    return new Response(csv, { headers: { ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="catalogo-revisao-fiscal.csv"',
    } });
  } catch {
    metric("fiscal.catalog_export_ms", performance.now() - start, { outcome: "error" });
    return new Response("Não foi possível exportar o catálogo fiscal.", { status: 503, headers });
  }
}
