import { z } from "zod";

export type FreightQuote = { id: string; name: string; carrier: string; priceCents: number; carrierPriceCents?: number; originCep?: string; sandbox?: boolean; days: number | null; packages?: unknown[] };

const service = z.object({
  id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
  name: z.string().min(1),
  price: z.union([z.string(), z.number()]).optional(),
  custom_price: z.union([z.string(), z.number()]).nullish(),
  delivery_time: z.number().int().nonnegative().optional(),
  custom_delivery_time: z.number().int().nonnegative().nullish(),
  company: z.object({ name: z.string() }),
  packages: z.array(z.unknown()).optional(),
});

export function parseCarrierQuotes(payload: unknown) {
  const rows = Array.isArray(payload) ? payload : [];
  const quotes = rows.flatMap((row): FreightQuote[] => {
    if (row && typeof row === "object" && "error" in row && row.error) return [];
    const parsed = service.safeParse(row);
    if (!parsed.success) return [];
    const s = parsed.data;
    const amount = String(s.custom_price ?? s.price ?? "");
    const priceCents = /^\d{1,7}(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : -1;
    const days = s.custom_delivery_time ?? s.delivery_time;
    if (priceCents < 0 || days === undefined) return [];
    return [{ id: String(s.id), name: s.name, carrier: s.company.name, priceCents, days, packages: s.packages }];
  });
  return [...new Map(quotes.map((quote) => [quote.id, quote])).values()].sort((a, b) => a.priceCents - b.priceCents);
}
