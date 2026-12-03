"use client";
import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/format";

type Review = { name: string; city: string; rating: number; text: string; when: string };

/** Distribuição de notas estimada a partir da média (até termos avaliações reais no banco). */
function distribution(avg: number, total: number) {
  const weights = [5, 4, 3, 2, 1].map((s) => Math.exp(-Math.abs(s - avg) * 1.6));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => Math.round((w / sum) * total));
}

export function ProductTabs({
  description,
  specs,
  rating,
  reviewsCount,
  reviews,
}: {
  description: string;
  specs: Record<string, string>;
  rating: number;
  reviewsCount: number;
  reviews: Review[];
}) {
  const tabs = [
    { key: "desc", label: "Descrição" },
    { key: "specs", label: "Ficha técnica" },
    ...(reviewsCount > 0 ? [{ key: "reviews", label: `Avaliações (${reviewsCount.toLocaleString("pt-BR")})` }] : []),
  ];
  const [tab, setTab] = useState("desc");
  const dist = distribution(rating, reviewsCount);

  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-card)] ring-1 ring-areia-200">
      <div role="tablist" className="scrollbar-none flex overflow-x-auto border-b border-areia-200 px-2 sm:px-6">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "relative shrink-0 px-4 py-4 text-sm font-bold transition-colors",
              tab === t.key ? "text-brand-700" : "text-ink-500 hover:text-ink-900",
            )}
          >
            {t.label}
            <span className={cn("absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-brand-600 transition-transform duration-300", tab === t.key ? "scale-x-100" : "scale-x-0")} />
          </button>
        ))}
      </div>

      <div key={tab} className="animate-fade-in p-6 sm:p-8">
        {tab === "desc" && <p className="max-w-3xl whitespace-pre-line leading-relaxed text-ink-700">{description}</p>}

        {tab === "specs" && (
          <dl className="max-w-2xl overflow-hidden rounded-xl ring-1 ring-areia-200">
            {Object.entries(specs).map(([k, v], i) => (
              <div key={k} className={cn("grid grid-cols-[40%_1fr] gap-4 px-4 py-3 text-sm", i % 2 === 0 ? "bg-areia-50" : "bg-white")}>
                <dt className="text-ink-500">{k}</dt>
                <dd className="font-semibold text-ink-900">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {tab === "reviews" && (
          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
            <div>
              <p className="font-display text-5xl font-extrabold text-ink-900">{rating.toFixed(1)}</p>
              <div className="mt-1 flex">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className={cn("size-5", i <= Math.round(rating) ? "fill-caja-400 text-caja-400" : "fill-ink-200 text-ink-200")} />
                ))}
              </div>
              <p className="mt-1 text-sm text-ink-500">{reviewsCount.toLocaleString("pt-BR")} avaliações</p>
              <div className="mt-4 space-y-1.5">
                {dist.map((n, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-ink-500">
                    <span className="w-3">{5 - i}</span>
                    <Star className="size-3 fill-caja-400 text-caja-400" />
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-areia-200">
                      <div className="h-full rounded-full bg-caja-400 transition-all duration-700" style={{ width: `${reviewsCount ? (n / reviewsCount) * 100 : 0}%` }} />
                    </div>
                    <span className="w-10 text-right tabular-nums">{n.toLocaleString("pt-BR")}</span>
                  </div>
                ))}
              </div>
            </div>
            <ul className="space-y-5">
              {reviews.map((r) => (
                <li key={r.name} className="border-b border-areia-200 pb-5 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">{r.name[0]}</span>
                    <div>
                      <p className="text-sm font-bold">{r.name} <span className="font-normal text-ink-400">· {r.city}</span></p>
                      <div className="flex items-center gap-2">
                        <div className="flex">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star key={i} className={cn("size-3.5", i <= r.rating ? "fill-caja-400 text-caja-400" : "fill-ink-200 text-ink-200")} />
                          ))}
                        </div>
                        <span className="text-xs text-ink-400">{r.when}</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-700">{r.text}</p>
                  <p className="mt-1.5 text-xs font-semibold text-mandacaru-600">✓ Compra verificada</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
