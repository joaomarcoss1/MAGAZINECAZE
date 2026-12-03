"use client";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useWishlist } from "@/store/wishlist";
import { useUI } from "@/store/ui";
import { useHydrated } from "@/components/cart/use-hydrated";
import { cn } from "@/lib/format";

/** Coração rápido dos cards: favoritos locais (página /favoritos), sem exigir login. */
export function FavoriteButton({ id, title, className, size = "sm" }: { id: string; title: string; className?: string; size?: "sm" | "md" }) {
  const hydrated = useHydrated();
  const on = useWishlist((s) => s.ids.includes(id));
  const toggle = useWishlist((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const [burst, setBurst] = useState(0);
  const active = hydrated && on;

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remover ${title} dos favoritos` : `Favoritar ${title}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const nowOn = toggle(id);
        if (nowOn) setBurst((b) => b + 1);
        toast({ title: nowOn ? "Salvo nos favoritos" : "Removido dos favoritos", description: title, tone: nowOn ? "success" : "info" });
      }}
      className={cn(
        "flex items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:scale-110 active:scale-90",
        size === "sm" ? "size-9" : "size-11",
        className,
      )}
    >
      <Heart
        key={burst}
        className={cn(
          size === "sm" ? "size-4.5" : "size-5",
          "transition-colors",
          active ? "animate-pop fill-coral-500 text-coral-500" : "text-ink-500",
        )}
      />
    </button>
  );
}
