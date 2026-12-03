import { z } from "zod";

export const adminOrderPageSize = 30;
export const adminOrderFilters = z.object({
  status: z.enum(["pending", "paid", "cancelled", "refunded", "expired"]).optional().catch(undefined),
  metodo: z.enum(["pix", "card"]).optional().catch(undefined),
  inicio: z.iso.date().optional().catch(undefined),
  fim: z.iso.date().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(Math.floor(Number.MAX_SAFE_INTEGER / adminOrderPageSize)).catch(1),
  consulta: z.string().max(600).optional().catch(undefined),
});

export const orderSearch = z.discriminatedUnion("field", [
  z.object({ field: z.literal("lookup_number"), value: z.string().regex(/^[A-Z0-9_-]{1,100}$/) }),
  z.object({ field: z.literal("lookup_email"), value: z.email().max(254) }),
  z.object({ field: z.literal("lookup_cpf"), value: z.string().regex(/^\d{11}$/) }),
]);
export type OrderSearch = z.infer<typeof orderSearch>;

export function parseOrderSearch(raw: string) {
  const value = raw.trim();
  const digits = value.replace(/\D/g, "");
  if (/^[\d.\s-]+$/.test(value) && digits.length === 11) {
    return orderSearch.safeParse({ field: "lookup_cpf", value: digits });
  }
  return value.includes("@")
    ? orderSearch.safeParse({ field: "lookup_email", value: value.toLowerCase() })
    : orderSearch.safeParse({ field: "lookup_number", value: value.toUpperCase() });
}

export function adminOrderParams(filters: z.infer<typeof adminOrderFilters>) {
  const params = new URLSearchParams();
  const { status, metodo, inicio, fim, consulta } = filters;
  for (const [key, value] of Object.entries({ status, metodo, inicio, fim, consulta })) if (value) params.set(key, value);
  return params;
}

export function orderFilterBounds(inicio?: string, fim?: string) {
  return {
    valid: !inicio || !fim || inicio <= fim,
    from: inicio && inicio + "T00:00:00.000Z",
    before: fim && new Date(Date.parse(fim + "T00:00:00.000Z") + 86_400_000).toISOString(),
  };
}
