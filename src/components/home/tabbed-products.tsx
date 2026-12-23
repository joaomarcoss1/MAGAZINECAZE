"use client";
import { useState } from "react";
import { cn } from "@/lib/format";

/** Abas que trocam a vitrine sem recarregar (os cards chegam prontos do servidor). */
export function TabbedProducts({ tabs }: { tabs: { key: string; label: string; content: React.ReactNode; count: number }[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  return (
    <div>
      <div role="tablist" className="scrollbar-none -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={active === t.key}
            onClick={() => setActive(t.key)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200",
              active === t.key ? "bg-brand-700 text-white shadow-md" : "bg-white text-ink-700 ring-1 ring-areia-200 hover:ring-brand-300",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" hidden={active !== t.key} className={cn(active === t.key && "animate-fade-in")}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
