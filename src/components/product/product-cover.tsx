import Image from "next/image";
import { catalogImageSource } from "@/lib/catalog/image-origins";
import type { CoverTheme, Product } from "@/lib/catalog/types";
import { productTypeLabel } from "@/lib/catalog/types";
import { cn } from "@/lib/format";
import { Icon } from "@/components/ui/icon";

/** Cores sólidas das capas geradas — da paleta da marca, sem gradiente. */
export const coverThemes: Record<CoverTheme, { bg: string; accent: string; text: string; rule: string }> = {
  atlantico: { bg: "bg-brand-900", accent: "text-caja-300", text: "text-white", rule: "bg-caja-300" },
  sol: { bg: "bg-sol-700", accent: "text-sol-100", text: "text-white", rule: "bg-sol-100" },
  caja: { bg: "bg-caja-200", accent: "text-sol-800", text: "text-ink-900", rule: "bg-sol-700" },
  mandacaru: { bg: "bg-mandacaru-800", accent: "text-mandacaru-100", text: "text-white", rule: "bg-caja-300" },
  coral: { bg: "bg-coral-600", accent: "text-coral-50", text: "text-white", rule: "bg-white" },
  noite: { bg: "bg-ink-900", accent: "text-sol-300", text: "text-white", rule: "bg-sol-400" },
};

/**
 * Capa do produto. Usa a imagem quando houver; senão gera uma capa
 * elegante e consistente com a identidade visual (sem depender de banco de imagens).
 */
export function ProductCover({
  product,
  size = "card",
  className,
  hideLabel = false,
  contentClassName,
  priority = false,
}: {
  product: Pick<Product, "title" | "type" | "coverTheme" | "coverIcon" | "imageUrl"> & { externalUrl?: string | null };
  size?: "card" | "hero" | "thumb";
  className?: string;
  /** Oculta o rótulo do tipo (ex.: quando um selo já ocupa o canto). */
  hideLabel?: boolean;
  contentClassName?: string;
  priority?: boolean;
}) {
  const source = catalogImageSource(product.imageUrl);
  if (source) {
    return (
      <div className={cn("relative overflow-hidden", product.externalUrl ? "bg-white" : "bg-areia-100", className)}>
        <Image
          src={source.url}
          unoptimized={source.local}
          alt={product.title}
          fill
          priority={priority}
          sizes={size === "hero" ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
          className={cn(
            product.externalUrl ? cn("object-contain", size === "thumb" ? "p-2" : "p-6 sm:p-9") : "object-cover",
          )}
        />
      </div>
    );
  }

  const t = coverThemes[product.coverTheme] ?? coverThemes.atlantico;
  // Capa editorial: cor sólida, tipo do produto, filete e título — como a capa de um livro.
  return (
    <div className={cn("relative overflow-hidden", t.bg, className)}>
      {size === "thumb" ? (
        <div className="flex h-full items-center justify-center">
          <Icon name={product.coverIcon} className={cn("size-2/5", t.accent)} />
        </div>
      ) : (
        <div className={cn("flex h-full flex-col justify-between", size === "hero" ? "p-8 sm:p-10" : "p-4", contentClassName)}>
          <div className="flex items-center justify-between gap-2">
            <span className={cn(hideLabel && "invisible", "font-semibold uppercase tracking-[0.18em]", t.accent, size === "hero" ? "text-xs" : "text-[10px]")}>
              {productTypeLabel[product.type]}
            </span>
            <Icon name={product.coverIcon} className={cn(t.accent, size === "hero" ? "size-7" : "size-4")} />
          </div>
          <div>
            <span className={cn("mb-3 block h-0.5", t.rule, size === "hero" ? "w-12" : "w-8")} aria-hidden />
            <p className={cn("font-display font-bold leading-tight", t.text, size === "hero" ? "text-4xl sm:text-5xl" : "line-clamp-3 text-lg")}>
              {product.title}
            </p>
            <p className={cn("mt-2 font-semibold uppercase tracking-[0.2em]", t.accent, size === "hero" ? "text-xs" : "text-[9px]")}>Magazine Cazé</p>
          </div>
        </div>
      )}
    </div>
  );
}
