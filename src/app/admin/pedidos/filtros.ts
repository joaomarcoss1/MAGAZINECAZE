"use server";

import { redirect } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { adminOrderFilters, adminOrderParams, parseOrderSearch } from "@/lib/orders/admin-filters";
import { createOrderSearchToken } from "@/lib/orders/admin-search-token";

export async function filterAdminOrders(form: FormData) {
  const user = await getCurrentUser();
  const allowed = canAccessArea(user, "pedidos");
  if (!allowed && !isDemoMode) return;
  const filters = adminOrderFilters.parse(Object.fromEntries(form));
  const params = adminOrderParams({ ...filters, consulta: undefined });
  const raw = form.get("busca");
  if (typeof raw === "string" && raw.trim() && allowed) {
    const search = parseOrderSearch(raw);
    const token = search.success ? createOrderSearchToken(user.id, search.data) : null;
    if (token) params.set("consulta", token);
    else params.set("erro", "busca");
  }
  redirect("/admin/pedidos" + (params.size ? "?" + params : ""));
}
