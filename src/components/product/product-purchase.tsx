"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/store/cart";
import { formatBRL } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { BuyBox } from "./buy-box";
import { FreightPreview } from "@/components/checkout/freight-options";
import { Price } from "@/components/ui/price";
import type { Product, ProductVariant } from "@/lib/catalog/types";
import type { CartProduct } from "@/lib/catalog/product-display";

type Purchasable = CartProduct & Pick<Product, "stock">;

function chooseProduct(product: Purchasable, variant?: ProductVariant) {
  return variant ? { ...product, variantId: variant.id, priceCents: variant.price_cents,
    compareAtCents: null, title: product.title + " — " + variant.label, stock: variant.stock } : product;
}

export function ProductPurchase({ product, variants, companion, paymentsPaused = false }: {
  product: Purchasable;
  variants: ProductVariant[];
  companion?: { product: Purchasable; variants: ProductVariant[] };
  paymentsPaused?: boolean;
}) {
  const router = useRouter();
  const addTogether = useCart((state) => state.addTogether);
  const companionSelect = useId();
  const [cartFull, setCartFull] = useState(false);
  const [pairedId, setPairedId] = useState(() => companion?.variants.find((option) => option.stock > 0)?.id ?? "");
  const [id, setId] = useState(() => variants.find((variant) => variant.stock > 0)?.id ?? "");
  const variant = variants.find((row) => row.id === id);
  const chosen = chooseProduct(product, variant);
  const paired = companion && chooseProduct(companion.product, companion.variants.find((option) => option.id === pairedId));
  const available = variants.length ? Boolean(variant && variant.stock > 0) : (product.stock ?? 1) > 0;
  return (
    <div className="grid gap-2">
      {variants.length > 0 && <>
        <label className="grid gap-1 text-sm font-semibold">Opção do produto
          <select value={id} onChange={(event) => setId(event.target.value)} className="h-11 rounded-xl border border-areia-200 bg-white px-3 transition focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100">
            <option value="">Selecione uma opção</option>
            {variants.map((option) => <option key={option.id} value={option.id} disabled={option.stock <= 0}>
              {option.label}{option.stock <= 0 ? " (esgotado)" : ""}
            </option>)}
          </select>
        </label>
        {variant && <Price priceCents={variant.price_cents} />}
      </>}
      {available && product.type === "fisico" && process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio" && <FreightPreview items={[{ id: product.id, variantId: variant?.id, quantity: 1 }]} />}
      {available ? <BuyBox key={variant?.id ?? product.id} product={chosen} paymentsPaused={paymentsPaused} /> : <p className="mt-4 text-sm text-ink-500">Produto ou opção indisponível.</p>}
      {available && companion && paired && (
        <section className="mt-5 space-y-3 rounded-2xl border border-areia-200 bg-areia-50 p-4">
          <h2 className="font-extrabold">Compre junto</h2>
          <p className="text-sm">
            {product.title} + <Link prefetch={false} href={"/produto/" + companion.product.slug} className="font-semibold underline">{companion.product.title}</Link>
          </p>
          {companion.variants.length > 0 && (
            <label className="grid gap-1 text-sm font-semibold" htmlFor={companionSelect}>Opção do produto complementar
              <select id={companionSelect} value={pairedId} onChange={(event) => setPairedId(event.target.value)} className="rounded-lg border border-areia-200 p-2">
                {companion.variants.map((option) => (
                  <option key={option.id} value={option.id} disabled={option.stock <= 0}>{option.label}</option>
                ))}
              </select>
            </label>
          )}
          <p className="text-sm font-bold">Subtotal dos dois {formatBRL(chosen.priceCents + paired.priceCents)}</p>
          <Button type="button" variant="outline" onClick={() => {
            if (addTogether(chosen, paired)) router.push("/carrinho");
            else setCartFull(true);
          }}>Adicionar os dois ao carrinho</Button>
          {cartFull && <p role="alert" className="text-sm">O carrinho comporta até 30 itens diferentes.</p>}
        </section>
      )}
    </div>
  );
}
