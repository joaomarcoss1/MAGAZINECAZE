"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, ShoppingCart, UserRound } from "lucide-react";
import { cartCount, useCart } from "@/store/cart";
import { useUI } from "@/store/ui";
import { useHydrated } from "@/components/cart/use-hydrated";
import { cn } from "@/lib/format";

/** Barra inferior no celular (padrão de apps de marketplace). */
export function MobileTabBar({ paused = false }: { paused?: boolean }) {
  const path = usePathname();
  const items = useCart((s) => s.items);
  const openCart = useUI((s) => s.openCart);
  const hydrated = useHydrated();
  const count = hydrated && !paused ? cartCount(items) : 0;
  if (path.startsWith("/checkout") || path.startsWith("/admin")) return null;

  const tab = (active: boolean) =>
    cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold transition-colors", active ? "text-sol-700" : "text-ink-500");

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-areia-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navegação principal">
      <div className="flex">
        <Link prefetch={false} href="/" className={tab(path === "/")}><Home className="size-5.5" /> Início</Link>
        <Link prefetch={false} href={paused ? "/selecao" : "/produtos"} className={tab(path.startsWith("/produtos") || path.startsWith("/categoria") || path.startsWith("/selecao"))}><LayoutGrid className="size-5.5" /> {paused ? "Seleção" : "Categorias"}</Link>
        {!paused && <Link prefetch={false} href="/favoritos" className={tab(path === "/favoritos")}><Heart className="size-5.5" /> Favoritos</Link>}
        {!paused && <button type="button" onClick={openCart} className={tab(false)}>
          <span className="relative">
            <ShoppingCart className="size-5.5" />
            {count > 0 && <span key={count} className="absolute -right-2.5 -top-1.5 flex min-w-4.5 animate-pop items-center justify-center rounded-full bg-sol-700 px-1 text-[10px] text-white">{count}</span>}
          </span>
          Carrinho
        </button>}
        <Link prefetch={false} href={paused ? "/entrar" : "/conta"} className={tab(path.startsWith("/conta"))}><UserRound className="size-5.5" /> Conta</Link>
      </div>
    </nav>
  );
}
