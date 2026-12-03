import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const entities: Record<string, string> = {
  products: "Produto",
  product_variants: "Variação",
  product_attributes: "Atributo",
  product_images: "Imagem",
  catalog_kit_components: "Item do kit",
};

const operations: Record<string, string> = { INSERT: "Criação", UPDATE: "Edição", DELETE: "Remoção" };

const fields: Record<string, string> = {
  title: "Nome", price_cents: "Preço base", category_slug: "Categoria", status: "Situação",
  active: "Visibilidade", stock: "Estoque", publish_at: "Agendamento", delivery_path: "Entrega digital",
  image_url: "Imagem de capa", created_by: "Responsável", sku: "SKU",
};

export default async function ProductHistory({ params }: { params: Promise<{ id: string }> }) {
  if (!canAccessArea(await getCurrentUser(), "catalogo")) notFound();
  const { id } = await params;
  const db = await createClient();
  if (!db || !z.uuid().safeParse(id).success) notFound();

  const { data, error } = await db.from("audit_log")
    .select("id,occurred_at,actor_id,entity,operation,changed_fields")
    .eq("entity_id", id).order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  if (error) throw new Error("Falha ao consultar o histórico do produto.");

  const actorIds = [...new Set(data.flatMap((item) => item.actor_id ? [item.actor_id] : []))];
  const profiles = actorIds.length ? await db.from("profiles").select("id,full_name").in("id", actorIds) : null;
  const names = new Map(profiles?.data?.map((profile) => [profile.id, profile.full_name]));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Histórico de alterações</h1>
        <Link href={"/admin/produtos/" + id} className="font-semibold text-brand-700 underline">Voltar à edição</Link>
      </header>
      {data.length === 0 ? <p>Nenhuma alteração registrada.</p> : (
        <>
          {data.length === 50 && <p className="text-sm text-ink-600">Exibindo os 50 registros mais recentes.</p>}
          <ol className="divide-y divide-areia-200 rounded-2xl border border-areia-200 bg-white">
            {data.map((item) => (
              <li key={item.id} className="space-y-1 p-4">
                <div className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-semibold">{entities[item.entity] ?? item.entity} · {operations[item.operation]}</span>
                  <time dateTime={item.occurred_at} className="text-sm text-ink-600">{formatDate(item.occurred_at)}</time>
                </div>
                <p className="break-all text-sm">{item.actor_id ? names.get(item.actor_id) || item.actor_id : "Sem usuário associado"}</p>
                {item.operation === "UPDATE" && (
                  <p className="text-sm text-ink-600">{(item.changed_fields as string[]).map((field) => fields[field] ?? field.replaceAll("_", " ")).join(", ")}</p>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
