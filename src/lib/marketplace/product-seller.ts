import "server-only";
import { createPublicClient } from "@/lib/supabase/server";

export type ProductSeller = { slug: string; store_name: string; city: string; state: string };

/** Loja parceira que vende o produto; null para produtos da própria Magazine Cazé ou se o marketplace não estiver no banco. */
export async function getProductSeller(productId: string): Promise<ProductSeller | null> {
  const db = createPublicClient();
  if (!db || !/^[0-9a-f-]{36}$/i.test(productId)) return null;
  const { data, error } = await db.rpc("product_seller", { p_product: productId }).maybeSingle<ProductSeller>();
  return error ? null : data;
}
