"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Menu } from "lucide-react";
import type { Category } from "@/lib/catalog/types";
import { Icon } from "@/components/ui/icon";
import { coverThemes } from "@/components/product/product-cover";
import { cn } from "@/lib/format";

/** Menu "Todas as categorias" (mega menu ao passar o mouse / clicar). */
export function CategoryMenu({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const c = categories[hover];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const enter = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <div className="relative shrink-0" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-bold transition",
          open ? "bg-brand-700 text-white" : "text-ink-900 hover:bg-brand-50",
        )}
      >
        <Menu className="size-4.5" /> Todas as categorias
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 flex w-[44rem] animate-slide-up overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-lift)] ring-1 ring-black/5">
          <ul className="w-64 border-r border-areia-200 bg-areia-50 py-2">
            {categories.map((cat, i) => (
              <li key={cat.slug}>
                <Link
                  href={`/categoria/${cat.slug}`}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition",
                    hover === i ? "bg-white text-brand-800" : "text-ink-700",
                  )}
                >
                  <Icon name={cat.icon} className="size-4.5 text-brand-500" />
                  <span className="flex-1">{cat.name}</span>
                  <ChevronRight className={cn("size-4 transition", hover === i ? "translate-x-0.5 text-brand-500" : "text-ink-200")} />
                </Link>
              </li>
            ))}
          </ul>
          {c && (
            <div key={c.slug} className="flex flex-1 animate-fade-in flex-col p-6">
              <div className={cn("flex h-36 items-end rounded-xl bg-gradient-to-br p-5", coverThemes[c.theme].bg)}>
                <Icon name={c.icon} className={cn("mr-3 size-10", coverThemes[c.theme].accent)} />
                <p className={cn("font-display text-2xl font-extrabold", coverThemes[c.theme].text)}>{c.name}</p>
              </div>
              <p className="mt-4 text-sm text-ink-500">{c.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                {[
                  ["Mais vendidos", "mais-vendidos"],
                  ["Novidades", "novidades"],
                  ["Melhor avaliados", "avaliacao"],
                  ["Menor preço", "menor-preco"],
                ].map(([l, o]) => (
                  <Link key={o} href={`/categoria/${c.slug}?ordem=${o}`} onClick={() => setOpen(false)} className="rounded-full bg-areia-100 px-3 py-1.5 font-medium text-ink-700 transition hover:bg-brand-50 hover:text-brand-800">
                    {l}
                  </Link>
                ))}
              </div>
              <Link href={`/categoria/${c.slug}`} onClick={() => setOpen(false)} className="mt-auto flex items-center gap-1 pt-4 text-sm font-bold text-brand-600 hover:gap-2 transition-all">
                Ver toda a categoria <ChevronRight className="size-4" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
