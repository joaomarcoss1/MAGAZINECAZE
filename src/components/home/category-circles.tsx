import Link from "next/link";
import type { Category } from "@/lib/catalog/types";
import { Icon } from "@/components/ui/icon";
import { coverThemes } from "@/components/product/product-cover";
import { cn } from "@/lib/format";

/** Atalhos de categoria em círculos (estilo Shopee / Mercado Livre). */
export function CategoryCircles({ categories }: { categories: Category[] }) {
  return (
    <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 py-1 sm:gap-6 lg:mx-0 lg:justify-between lg:px-0">
      {categories.map((c, i) => (
        <Link key={c.slug} href={`/categoria/${c.slug}`} className="group flex w-20 shrink-0 animate-fade-up flex-col items-center gap-2 text-center sm:w-24" style={{ animationDelay: `${i * 50}ms` }}>
          <span
            className={cn(
              "flex size-16 items-center justify-center rounded-full bg-gradient-to-br shadow-md ring-4 ring-white transition-all duration-300 ease-[var(--ease-spring)] group-hover:-translate-y-1 group-hover:scale-110 group-hover:shadow-xl sm:size-20",
              coverThemes[c.theme].bg,
            )}
          >
            <Icon name={c.icon} className={cn("size-7 transition-transform duration-300 group-hover:rotate-[-8deg] sm:size-9", coverThemes[c.theme].accent)} />
          </span>
          <span className="text-xs font-semibold leading-tight text-ink-700 group-hover:text-brand-700 sm:text-[13px]">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}
