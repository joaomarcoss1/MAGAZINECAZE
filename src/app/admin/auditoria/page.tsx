import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const entities: Record<string, { label: string; path?: string }> = {
  orders: { label: "Pedido", path: "/admin/pedidos/" },
  order_shipping_labels: { label: "Etiqueta", path: "/admin/pedidos/" },
  supplier_order_items: { label: "Repasse", path: "/admin/pedidos/" },
  order_returns: { label: "Devolução", path: "/admin/pedidos/" },
  order_notifications: { label: "Reenvio de acesso", path: "/admin/pedidos/" },
  fiscal_documents: { label: "Homologação fiscal", path: "/admin/fiscal/" },
  customer_invoices: { label: "Nota fiscal", path: "/admin/fiscal/" },
  refund_requests: { label: "Solicitação de reembolso", path: "/admin/pedidos/" },
  products: { label: "Produto", path: "/admin/produtos/" },
  product_images: { label: "Imagem de produto", path: "/admin/produtos/" },
  product_variants: { label: "Variação", path: "/admin/produtos/" },
  product_attributes: { label: "Atributo", path: "/admin/produtos/" },
  catalog_kit_components: { label: "Componente de kit", path: "/admin/produtos/" },
  customer_admin_notes: { label: "Nota interna", path: "/admin/clientes/" },
  customer_checkout_blocks: { label: "Bloqueio de compras", path: "/admin/clientes/" },
  free_shipping_rules: { label: "Regra de frete grátis" },
  suppliers: { label: "Fornecedor" },
  product_suppliers: { label: "Vínculo de fornecedor", path: "/admin/produtos/" },
  affiliates: { label: "Afiliado" },
  privacy_requests: { label: "Solicitação de privacidade" },
  course_modules: { label: "Módulo de curso", path: "/admin/cursos/" },
  course_lessons: { label: "Aula de curso", path: "/admin/cursos/" },
  course_certificate_settings: { label: "Configuração do certificado", path: "/admin/cursos/" },
  catalog_imports: { label: "Importação de catálogo", path: "/admin/produtos/importacoes?lote=" },
};

const verb: Record<string, string> = { INSERT: "Criação", UPDATE: "Alteração", DELETE: "Remoção" };

export default async function AuditPage() {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const db = await createClient();
  if (!db) notFound();
  const { data, error } = await db.from("audit_log").select("id,occurred_at,actor_id,entity,entity_id,operation,changed_fields")
    .order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(100);
  if (error) throw new Error("Falha ao carregar a auditoria.");
  const ids = [...new Set(data.flatMap((row) => row.actor_id ? [row.actor_id] : []))];
  const names = ids.length ? await db.from("profiles").select("id,full_name").in("id", ids) : null;
  const actors = new Map(names?.data?.map(({ id, full_name }) => [id, full_name]));

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Auditoria</h1>
      {data.length === 100 && <p className="text-sm text-ink-600">Exibindo os 100 registros mais recentes.</p>}
      {data.length === 0 ? <p>Nenhuma alteração registrada.</p> : (
        <ol className="divide-y divide-areia-200 rounded-xl border border-areia-200 bg-white">
          {data.map((row) => {
            const entity = entities[row.entity];
            return (
              <li className="space-y-1 p-4" key={row.id}>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-semibold">{verb[row.operation]} · {entity?.label ?? row.entity}</span>
                  <time className="text-sm text-ink-600" dateTime={row.occurred_at}>{formatDate(row.occurred_at)}</time>
                </div>
                <p className="break-all text-sm">{row.actor_id ? actors.get(row.actor_id) || row.actor_id : "Sem usuário associado"}</p>
                {row.operation === "UPDATE" && <p className="text-sm text-ink-600">{(row.changed_fields as string[]).join(", ")}</p>}
                {entity?.path && row.operation !== "DELETE" && (
                  <Link className="inline-block text-sm font-semibold underline" href={entity.path + row.entity_id}>Abrir registro</Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
