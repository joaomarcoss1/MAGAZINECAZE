import Link from "next/link";
import type { ComponentProps } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/format";

type Variant = "buy" | "cart" | "primary" | "outline" | "ghost" | "pix" | "soft" | "white";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  // Laranja Sol: só para ações de compra
  buy: "btn-shine bg-gradient-to-b from-sol-400 to-sol-600 text-white shadow-[0_8px_20px_-8px_rgb(246_101_16/0.7),inset_0_1px_0_rgb(255_255_255/0.25)] hover:shadow-[0_12px_28px_-8px_rgb(246_101_16/0.8),inset_0_1px_0_rgb(255_255_255/0.25)] hover:-translate-y-0.5",
  // Amarelo Cajá: "adicionar ao carrinho" (secundário de compra, estilo marketplaces)
  cart: "btn-shine bg-gradient-to-b from-caja-300 to-caja-400 text-ink-900 shadow-[0_6px_16px_-8px_rgb(245_179_8/0.8),inset_0_1px_0_rgb(255_255_255/0.5)] hover:from-caja-400 hover:to-caja-500 hover:-translate-y-0.5",
  primary: "bg-brand-700 text-white shadow-sm hover:bg-brand-800 hover:-translate-y-0.5",
  outline: "border border-ink-200 bg-white text-ink-900 hover:border-brand-400 hover:text-brand-800 hover:shadow-sm",
  ghost: "text-brand-800 hover:bg-brand-50",
  pix: "btn-shine bg-gradient-to-b from-mandacaru-500 to-mandacaru-600 text-white shadow-[0_8px_20px_-8px_rgb(31_157_107/0.7)] hover:-translate-y-0.5",
  soft: "bg-brand-50 text-brand-800 hover:bg-brand-100",
  white: "bg-white text-ink-900 shadow-sm ring-1 ring-black/5 hover:shadow-md hover:-translate-y-0.5",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm rounded-lg",
  md: "h-11 px-5 text-sm rounded-xl",
  lg: "h-13 px-7 text-base rounded-xl",
  icon: "size-10 rounded-full",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex select-none items-center justify-center gap-2 font-semibold",
    "transition-all duration-200 ease-[var(--ease-out-expo)]",
    "active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant,
  size,
  className,
  loading,
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
