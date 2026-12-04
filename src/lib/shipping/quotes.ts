import "server-only";
import { metric } from "@vercel/functions";
import { cachedRedis, isSharedCacheConfigured } from "@/lib/cache/shared-redis";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { createAdminClient, createPublicClient } from "@/lib/supabase/server";
import { shippingFor } from "@/lib/shipping";
import { parseCarrierQuotes, type FreightQuote } from "./carrier-response";
import { discountCheapestFreight } from "./free-shipping";

export type { FreightQuote } from "./carrier-response";

export type FreightLine = { productId: string; variantId?: string; quantity: number; unitPriceCents: number };
const dimensions = z.object({
  weight_grams: z.number().int().positive(), width_mm: z.number().int().positive(),
  height_mm: z.number().int().positive(), length_mm: z.number().int().positive(),
});
type PackedLine = { id: string; width: number; height: number; length: number; weight: number; quantity: number; insurance_value: number };
const quoteLifetime = 300;
const cachedQuoteSet = z.object({
  expiresAt: z.number().refine((value) => value > Date.now()),
  quotes: z.array(z.object({
    id: z.string().regex(/^\d+$/), name: z.string(), carrier: z.string(),
    priceCents: z.number().int().nonnegative(), days: z.number().int().nonnegative(),
    packages: z.array(z.unknown()).optional(),
  })).min(1),
});
export class FreightError extends Error {}

export function usesCarrierQuotes() {
  return process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio";
}

async function fetchQuotes(host: string, from: string, to: string, products: PackedLine[]) {
  const token = process.env.MELHOR_ENVIO_TOKEN;
  const agent = process.env.MELHOR_ENVIO_USER_AGENT;
  if (!token || !agent) throw new FreightError("Cotação de frete indisponível.");
  const response = await fetch(host + "/api/v2/me/shipment/calculate", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Bearer ${token}`, "User-Agent": agent, Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ from: { postal_code: from }, to: { postal_code: to }, products, options: { receipt: false, own_hand: false } }),
  }).catch(() => null);
  if (!response?.ok) throw new FreightError("A transportadora não respondeu. Tente novamente.");
  const quotes = parseCarrierQuotes(await response.json().catch(() => null));
  if (!quotes.length) throw new FreightError("Nenhuma opção de frete para este carrinho e CEP.");
  return { quotes, expiresAt: Date.now() + quoteLifetime * 1000 };
}

const cachedQuotes = unstable_cache(fetchQuotes, ["melhor-envio-quotes-v2"], { revalidate: quoteLifetime });

export async function getFreightQuotes(cep: string, lines: FreightLine[], subtotal: number): Promise<FreightQuote[]> {
  if (!usesCarrierQuotes()) {
    return [{ id: "fixo", name: "Entrega padrão", carrier: "Magazine Cazé", priceCents: shippingFor(subtotal), days: null }];
  }
  const from = process.env.MELHOR_ENVIO_ORIGIN_CEP ?? "";
  const sandbox = process.env.MELHOR_ENVIO_SANDBOX !== "0";
  if (!/^\d{8}$/.test(from)) throw new FreightError("CEP de origem não configurado.");
  const db = createPublicClient();
  if (!db) throw new FreightError("Catálogo indisponível.");
  const variants = lines.flatMap((line) => line.variantId ? [line.variantId] : []);
  const ids = [...new Set(lines.map((line) => line.productId))];
  const cols = "id,weight_grams,width_mm,height_mm,length_mm";
  const [products, options] = await Promise.all([
    db.from("catalog_readable_products").select(cols).in("id", ids),
    variants.length ? db.from("product_variants").select(`${cols},product_id`).in("id", variants) : { data: [], error: null },
  ]);
  if (products.error || options.error) throw new FreightError("Não foi possível consultar as dimensões.");
  const packed = lines.map((line) => {
    const base = products.data.find((product) => product.id === line.productId);
    const option = options.data.find((row) => row.id === line.variantId && row.product_id === line.productId);
    const parsed = dimensions.safeParse(option ?? base);
    if (!parsed.success || (line.variantId && !option)) throw new FreightError("Um produto está sem peso ou dimensões para entrega.");
    const d = parsed.data;
    return { id: line.variantId ?? line.productId, quantity: line.quantity, weight: d.weight_grams / 1000,
      width: Math.ceil(d.width_mm / 10), height: Math.ceil(d.height_mm / 10), length: Math.ceil(d.length_mm / 10),
      insurance_value: line.unitPriceCents / 100 };
  }).sort((a, b) => a.id.localeCompare(b.id));
  const host = sandbox ? "https://sandbox.melhorenvio.com.br" : "https://melhorenvio.com.br";
  const key = [host, from, cep, packed, createHash("sha256").update(process.env.MELHOR_ENVIO_TOKEN ?? "").digest("hex")];
  const start = performance.now();
  const cached = isSharedCacheConfigured()
    ? await cachedRedis("freight", key, quoteLifetime, cachedQuoteSet, () => fetchQuotes(host, from, cep, packed))
    : { value: await cachedQuotes(host, from, cep, packed), outcome: "platform_cache" };
  metric("shipping.cache_ms", performance.now() - start, { kind: "freight", outcome: cached.outcome });
  const quotes = cached.value.expiresAt > Date.now() ? cached.value.quotes : (await fetchQuotes(host, from, cep, packed)).quotes;
  const admin = createAdminClient();
  if (!admin) throw new FreightError("Não foi possível consultar as regras de frete.");
  const { data, error } = await admin.from("free_shipping_rules").select("id")
    .eq("enabled", true).lte("cep_start", cep).gte("cep_end", cep).lte("minimum_cents", subtotal).limit(1);
  if (error) throw new FreightError("Não foi possível consultar as regras de frete.");
  return discountCheapestFreight(quotes, data.length > 0).map((quote) => ({ ...quote, originCep: from, sandbox }));
}

export function freightOptions(quotes: FreightQuote[]) {
  return quotes.map(({ id, name, carrier, priceCents, days }) => ({ id, name, carrier, priceCents, days }));
}
