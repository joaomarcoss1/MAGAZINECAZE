"use client";
import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronDown, Star } from "lucide-react";
import { cn, formatDate } from "@/lib/format";

/** Avaliação verificada (somente de quem comprou), como vem do banco. */
export type VerifiedReview = { id: string; score: number; body: string; reply: string | null; created_at: string };

/** Distribuição: real quando há avaliações carregadas; senão estimada a partir da média. */
function distribution(avg: number, total: number, reviews: VerifiedReview[]) {
  if (reviews.length) {
    const counts = [5, 4, 3, 2, 1].map((s) => reviews.filter((r) => r.score === s).length);
    return counts.map((c) => Math.round((c / reviews.length) * total));
  }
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
  reviewHref,
  faq = [],
}: {
  description: string;
  specs: Record<string, string>;
  rating: number;
  reviewsCount: number;
  reviews: VerifiedReview[];
  /** Link para o comprador avaliar (oculto em produtos de parceiros e no modo demonstração). */
  reviewHref?: string;
  faq?: { question: string; answer: string }[];
}) {
  const showReviews = reviewsCount > 0 || reviews.length > 0 || Boolean(reviewHref);
  const tabs = [
    { key: "desc", label: "Descrição" },
    { key: "specs", label: "Ficha técnica" },
  ];
  const [tab, setTab] = useState("desc");
  const dist = distribution(rating, reviewsCount, reviews);

  return (
    <div className="space-y-6">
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

        </div>
      </section>
          {showReviews && (
            <section id="avaliacoes" className="rounded-3xl bg-white p-6 shadow-[var(--shadow-card)] ring-1 ring-areia-200 sm:p-8">
              <h2 className="mb-5 text-xl font-extrabold text-ink-900">Avaliações</h2>
            <div className={cn("grid gap-8", reviewsCount > 0 && "lg:grid-cols-[280px_1fr]")}>
              <div className={cn(reviewsCount === 0 && "hidden")}>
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
              <div>
                {reviewHref && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4">
                    <p className="text-sm text-brand-800">Comprou este produto? Conte como foi para outros clientes.</p>
                    <Link href={reviewHref} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-95">
                      Avaliar produto
                    </Link>
                  </div>
                )}
                {reviews.length === 0 ? (
                  <p className="text-sm text-ink-500">Ainda não há avaliações publicadas.</p>
                ) : (
                  <ul className="space-y-5">
                    {reviews.map((r) => (
                      <li key={r.id} className="border-b border-areia-200 pb-5 last:border-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex">
                            {[1, 2, 3, 4, 5].map((i) => (
                              <Star key={i} className={cn("size-3.5", i <= r.score ? "fill-caja-400 text-caja-400" : "fill-ink-200 text-ink-200")} />
                            ))}
                          </div>
                          <span className="flex items-center gap-1 text-xs font-semibold text-mandacaru-600">
                            <BadgeCheck className="size-3.5" /> Compra verificada
                          </span>
                          <span className="text-xs text-ink-400">· {formatDate(r.created_at)}</span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">{r.body}</p>
                        {r.reply && (
                          <p className="mt-3 whitespace-pre-wrap rounded-xl bg-areia-100 p-3 text-sm text-ink-700">
                            <strong className="text-ink-900">Resposta da loja</strong>
                            <br />
                            {r.reply}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            </section>
          )}
          {faq.length > 0 && (
            <section id="perguntas" className="rounded-3xl bg-white p-6 shadow-[var(--shadow-card)] ring-1 ring-areia-200 sm:p-8">
              <h2 className="mb-5 text-xl font-extrabold text-ink-900">Perguntas frequentes</h2>
            <div className="max-w-3xl space-y-3">
              {faq.map(({ question, answer }, i) => (
                <details key={i} className="group/faq rounded-xl bg-areia-50 ring-1 ring-areia-200 open:bg-white open:shadow-[var(--shadow-card)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-semibold text-ink-900">
                    {question}
                    <ChevronDown className="size-4 shrink-0 text-ink-400 transition-transform group-open/faq:rotate-180" />
                  </summary>
                  <p className="whitespace-pre-wrap px-4 pb-4 text-sm leading-relaxed text-ink-700">{answer}</p>
                </details>
              ))}
            </div>
            </section>
          )}
    </div>
  );
}
