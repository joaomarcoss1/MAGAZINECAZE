import { catalogQuery, type CatalogParams } from "./pagination";
import type { Product, ProductQuery } from "./types";

export const adminProductStatus = { active: "Ativo", draft: "Rascunho", archived: "Arquivado" } as const;
export type AdminCatalogQuery = ProductQuery & { status?: Product["status"] };

export function adminCatalogQuery(params: CatalogParams & { status?: string | string[] }): AdminCatalogQuery {
  const { status } = params;
  return { ...catalogQuery(params), status: typeof status === "string" && Object.hasOwn(adminProductStatus, status)
    ? status as Product["status"] : undefined };
}

export function adminCatalogParams(query: AdminCatalogQuery, page?: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query.q, categoria: query.category, tipo: query.type, status: query.status })) {
    if (value) params.set(key, value);
  }
  if (page && page > 1) params.set("pagina", String(page));
  return params;
}
