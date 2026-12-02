import { z } from "zod";
import type { FreightQuote } from "./carrier-response";

const cep = z.string().trim().regex(/^\d{5}-?\d{3}$/).transform((value) => value.replace("-", ""));

export const freeShippingRule = z.object({
  name: z.string().trim().min(1).max(80),
  cep_start: cep,
  cep_end: cep,
  minimum_cents: z.string().trim().regex(/^\d{1,7}([,.]\d{1,2})?$/)
    .transform((value) => Math.round(Number(value.replace(",", ".")) * 100)),
}).refine((rule) => rule.cep_start <= rule.cep_end);

export type FreeShippingRule = z.output<typeof freeShippingRule> & { id: string; enabled: boolean };

export function discountCheapestFreight(quotes: FreightQuote[], eligible: boolean): FreightQuote[] {
  if (!eligible || quotes.length === 0) return quotes;
  const cheapest = quotes.reduce((best, quote) => quote.priceCents < best.priceCents ? quote : best);
  if (cheapest.priceCents === 0) return quotes;
  return quotes.map((quote) =>
    quote.id === cheapest.id ? { ...quote, carrierPriceCents: quote.priceCents, priceCents: 0 } : quote,
  );
}
