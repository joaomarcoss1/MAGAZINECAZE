import "server-only";
import { getProductsByIds, getProductVariants } from "@/lib/catalog/repository";
import type { StorefrontEvent, StorefrontItem } from "@/lib/operations/storefront-events";
import { ga4Identity } from "./ga4";

export async function buildGa4Funnel(
  event: StorefrontEvent, lines: StorefrontItem[], visitor: string, pseudonymKey: string,
) {
  const productIds = [...new Set(lines.map((line) => line.id))];
  const variantProductIds = [...new Set(lines.flatMap((line) => line.variantId ? [line.id] : []))];
  const [products, variants] = await Promise.all([getProductsByIds(productIds), getProductVariants(variantProductIds)]);
  const items = [];
  let totalCents = 0;
  for (const line of lines) {
    const product = products.find(({ id }) => id === line.id);
    if (!product) return null;
    const variant = line.variantId && variants.find(({ id, product_id }) => id === line.variantId && product_id === line.id);
    if (line.variantId && (!variant || product.type !== "fisico")) return null;
    const cents = variant ? variant.price_cents : product.priceCents;
    const quantity = product.type === "fisico" ? line.quantity : 1;
    totalCents += quantity * cents;
    items.push({ item_id: variant ? variant.id : product.id, quantity, price: cents / 100 });
  }
  return {
    ...ga4Identity(visitor, pseudonymKey),
    events: [{ name: event, params: { currency: "BRL", value: totalCents / 100, items } }],
  };
}
