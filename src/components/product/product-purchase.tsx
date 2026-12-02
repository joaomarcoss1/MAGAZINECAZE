"use client";

import { useState } from "react";
import { AddToCartButton } from "./add-to-cart-button";
import { FreightPreview } from "@/components/checkout/freight-options";
import { Price } from "@/components/ui/price";
import type { Product, ProductVariant } from "@/lib/catalog/types";

export function ProductPurchase({ product, variants }: { product: Product; variants: ProductVariant[] }) {
  const [id, setId] = useState(() => variants.find((variant) => variant.stock > 0)?.id ?? "");
  const variant = variants.find((row) => row.id === id);
  const chosen = variant ? { ...product, variantId: variant.id, priceCents: variant.price_cents,
    compareAtCents: null, title: `${product.title} — ${variant.label}`, stock: variant.stock } : product;
  const available = variants.length ? Boolean(variant && variant.stock > 0) : (product.stock ?? 1) > 0;
  return (
    <div className="grid gap-2">
      {variants.length > 0 && <>
        <label className="grid gap-1 text-sm font-semibold">Opção do produto
          <select value={id} onChange={(event) => setId(event.target.value)} className="rounded-lg border border-areia-200 p-2">
            <option value="">Selecione uma opção</option>
            {variants.map((option) => <option key={option.id} value={option.id} disabled={option.stock <= 0}>
              {option.label}{option.stock <= 0 ? " (esgotado)" : ""}
            </option>)}
          </select>
        </label>
        {variant && <Price priceCents={variant.price_cents} />}
      </>}
      {available && product.type === "fisico" && process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio" && <FreightPreview items={[{ id: product.id, variantId: variant?.id, quantity: 1 }]} />}
      {available ? <>
        <AddToCartButton product={chosen} buyNow size="lg" className="w-full" />
        <AddToCartButton product={chosen} size="lg" className="w-full" />
      </> : <p className="text-sm text-ink-500">Produto ou opção indisponível.</p>}
    </div>
  );
}
