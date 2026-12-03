"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useWishlist } from "@/store/wishlist";
import { useHydrated } from "@/components/cart/use-hydrated";

export function WishlistLink() {
  const n = useWishlist((s) => s.ids.length);
  const hydrated = useHydrated();
  return (
    <Link href="/favoritos" aria-label="Favoritos" className="group relative hidden rounded-xl p-2 text-white transition hover:bg-white/10 sm:block">
      <Heart className="size-6 transition-transform group-hover:scale-110" />
      {hydrated && n > 0 && (
        <span className="absolute right-0.5 top-0.5 flex size-4.5 animate-pop items-center justify-center rounded-full bg-coral-500 text-[10px] font-bold">{n}</span>
      )}
    </Link>
  );
}
