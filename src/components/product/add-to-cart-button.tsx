"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ExternalLink, ShoppingCart, Zap } from "lucide-react";
import type { CartProduct } from "@/lib/catalog/product-display";
import { externalStoreLabel } from "@/lib/catalog/types";
import { useCart } from "@/store/cart";
import { useUI } from "@/store/ui";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/format";
import { useHydrated } from "@/components/cart/use-hydrated";

/** Link para a loja parceira (produtos de afiliados). */
export function PartnerLink({ product, className, size = "md" }: { product: Pick<CartProduct, "externalUrl" | "externalStore">; className?: string; size?: "sm" | "md" | "lg" }) {
  if (!product.externalUrl) return null;
  const store = product.externalStore ? externalStoreLabel[product.externalStore] : "loja parceira";
  return (
    <a
      href={product.externalUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={buttonClass("primary", size, className)}
      onClick={(e) => e.stopPropagation()}
    >
      Ver na {store} <ExternalLink className="size-4" />
    </a>
  );
}

export function AddToCartButton({
  product,
  className,
  size = "md",
  buyNow = false,
  quantity = 1,
  compact = false,
}: {
  product: CartProduct;
  className?: string;
  size?: "sm" | "md" | "lg";
  buyNow?: boolean;
  quantity?: number;
  /** Botão redondo só com ícone (cards no celular). */
  compact?: boolean;
}) {
  const add = useCart((s) => s.add);
  const toast = useUI((s) => s.toast);
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const ready = useHydrated();

  if (product.externalUrl) return <PartnerLink product={product} className={className} size={size} />;

  if (buyNow) {
    return (
      <Button
        variant="buy"
        size={size}
        className={className}
        disabled={!ready}
        onClick={() => {
          add(product, quantity);
          router.push("/checkout");
        }}
      >
        <Zap className="size-4 fill-current" /> Comprar agora
      </Button>
    );
  }

  const onAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    add(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
    // Aviso em vez de abrir a gaveta: o cliente segue na página (ex.: adicionar outro tamanho).
    toast({ title: "Adicionado ao carrinho", description: product.title, action: "cart" });
  };

  if (compact) {
    return (
      <button
        type="button"
        disabled={!ready}
        onClick={onAdd}
        aria-label={`Adicionar ${product.title} ao carrinho`}
        className={cn(
          "flex size-10 items-center justify-center rounded-full shadow-md transition-all duration-200 active:scale-90",
          added ? "bg-mandacaru-500 text-white" : "bg-sol-500 text-white hover:bg-sol-600 hover:shadow-lg",
          className,
        )}
      >
        {added ? <Check className="size-4.5 animate-pop" /> : <ShoppingCart className="size-4.5" />}
      </button>
    );
  }

  return (
    <Button variant={added ? "pix" : "cart"} size={size} className={className} disabled={!ready} onClick={onAdd}>
      {added ? <Check className="size-4 animate-pop" /> : <ShoppingCart className="size-4" />}
      {added ? "Adicionado!" : "Adicionar ao carrinho"}
    </Button>
  );
}
