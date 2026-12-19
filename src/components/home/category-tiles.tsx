import Link from "next/link";
import type { Category } from "@/lib/catalog/types";
import { Icon } from "@/components/ui/icon";
import { coverThemes } from "@/components/product/product-cover";
import { cn } from "@/lib/format";

export function CategoryTiles({ categories }: { categories: Category[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {categories.map((c) => (
        <Link prefetch={false}
          key={c.slug}
          href={`/categoria/${c.slug}`}
          className="group flex min-h-28 flex-col items-start gap-3 rounded-xl border border-areia-300/70 bg-white p-4 text-left transition hover:border-brand-300 hover:bg-brand-50"
        >
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-full bg-gradient-to-br",
              coverThemes[c.theme]?.bg ?? coverThemes.atlantico.bg,
            )}
          >
            <Icon name={c.icon} className={cn("size-4.5", coverThemes[c.theme]?.accent ?? coverThemes.atlantico.accent)} />
          </span>
          <span className="text-sm font-bold leading-tight text-ink-900">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}
