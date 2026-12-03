"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Clock, Loader2, Search, TrendingUp } from "lucide-react";
import type { Category, CoverTheme, ProductType } from "@/lib/catalog/types";
import { cn, formatBRL } from "@/lib/format";
import { ProductCover } from "@/components/product/product-cover";

type Suggestion = {
  slug: string;
  title: string;
  type: ProductType;
  priceCents: number | null;
  coverTheme: CoverTheme;
  coverIcon: string;
  imageUrl: string | null;
};

const trending = ["ENEM 2027", "Redação", "Concurso PM", "Eletricista", "Kindle", "Kit MEI"];
const HISTORY_KEY = "caze-buscas";

function readHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function SearchBar({ categories, className }: { categories: Category[]; className?: string }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [open, setOpen] = useState(false);
  // Resultado guardado junto do termo pesquisado: o que aparece é sempre derivado do termo atual.
  const [result, setResult] = useState<{ term: string; items: Suggestion[]; cats: { slug: string; title: string }[] }>({ term: "", items: [], cats: [] });
  const [history, setHistory] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  const term = q.trim();
  const fresh = result.term === term;
  const items = term.length >= 2 && fresh ? result.items : [];
  const cats = term.length >= 2 && fresh ? result.cats : [];
  const loading = term.length >= 2 && !fresh;

  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const [r, sug] = await Promise.all([
          fetch(`/api/busca?q=${encodeURIComponent(term)}`, { signal: ctrl.signal }),
          term.length >= 3 ? fetch(`/api/catalogo/sugestoes?q=${encodeURIComponent(term)}`, { signal: ctrl.signal }).catch(() => null) : null,
        ]);
        const found: Suggestion[] = (await r.json()).items ?? [];
        const rows: { kind: string; slug: string; title: string }[] = sug?.ok ? await sug.json() : [];
        setResult({ term, items: found, cats: rows.filter((row) => row.kind === "category") });
        setActive(-1);
      } catch {
        /* cancelado: a busca principal continua disponível */
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function go(term: string) {
    const t = term.trim();
    setOpen(false);
    if (t) {
      const h = [t, ...readHistory().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
      } catch {}
    }
    const sp = new URLSearchParams();
    if (t) sp.set("q", t);
    if (cat) sp.set("categoria", cat);
    router.push(`/produtos${sp.size ? `?${sp}` : ""}`);
  }

  const showPanel = open;

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && items[active]) {
            setOpen(false);
            router.push(`/produto/${items[active].slug}`);
          } else go(q);
        }}
        className={cn(
          "flex h-11 w-full items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 transition-shadow",
          open && "ring-4 ring-caja-300/80",
        )}
      >
        <label className="relative hidden h-full shrink-0 items-center border-r border-areia-200 bg-areia-100 text-xs font-semibold text-ink-700 transition hover:bg-areia-200 md:flex">
          <span className="sr-only">Categoria</span>
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="h-full max-w-36 cursor-pointer appearance-none bg-transparent pl-3 pr-7 focus:outline-none"
          >
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 size-3.5" />
        </label>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setHistory(readHistory());
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(items.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          type="search"
          maxLength={120}
          placeholder="Busque por ENEM, concursos, cursos, livros..."
          aria-label="Buscar produtos"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          role="combobox"
          className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="flex h-full w-13 items-center justify-center bg-gradient-to-b from-caja-300 to-caja-400 text-ink-900 transition hover:from-caja-400 hover:to-caja-500"
        >
          {loading ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />}
        </button>
      </form>

      {showPanel && (
        <div id={listId} className="absolute inset-x-0 top-full z-50 mt-2 animate-slide-up overflow-hidden rounded-2xl bg-white text-ink-900 shadow-[var(--shadow-lift)] ring-1 ring-black/5">
          {q.trim().length >= 2 && cats.length > 0 && (
            <div className="flex flex-wrap gap-2 border-b border-areia-200 px-4 py-3" aria-label="Categorias sugeridas">
              {cats.map((c) => (
                <Link
                  key={c.slug}
                  href={`/categoria/${encodeURIComponent(c.slug)}`}
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                >
                  {c.title} <span className="font-normal text-brand-500">· Categoria</span>
                </Link>
              ))}
            </div>
          )}
          {q.trim().length >= 2 ? (
            items.length ? (
              <ul role="listbox" className="py-2">
                {items.map((s, i) => (
                  <li key={s.slug} role="option" aria-selected={i === active}>
                    <Link
                      href={`/produto/${s.slug}`}
                      onClick={() => setOpen(false)}
                      onMouseEnter={() => setActive(i)}
                      className={cn("flex items-center gap-3 px-4 py-2 transition", i === active && "bg-brand-50")}
                    >
                      <ProductCover product={s} size="thumb" className="size-11 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1 truncate text-sm">{s.title}</span>
                      <span className="shrink-0 text-sm font-bold">{s.priceCents ? formatBRL(s.priceCents) : "Parceiro"}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <button onClick={() => go(q)} className="w-full px-4 py-2.5 text-left text-sm font-semibold text-brand-600 hover:bg-areia-50">
                    Ver todos os resultados para “{q.trim()}”
                  </button>
                </li>
              </ul>
            ) : loading ? (
              <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10 rounded-lg" />)}</div>
            ) : (
              <p className="p-5 text-sm text-ink-500">Nenhum produto para “{q.trim()}”. Tente outro termo.</p>
            )
          ) : (
            <div className="space-y-4 p-4">
              {history.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-400">Buscas recentes</p>
                  <div className="flex flex-wrap gap-2">
                    {history.map((h) => (
                      <button key={h} onClick={() => go(h)} className="flex items-center gap-1.5 rounded-full bg-areia-100 px-3 py-1.5 text-sm text-ink-700 transition hover:bg-areia-200">
                        <Clock className="size-3.5 text-ink-400" /> {h}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-400">Em alta</p>
                <div className="flex flex-wrap gap-2">
                  {trending.map((h) => (
                    <button key={h} onClick={() => go(h)} className="flex items-center gap-1.5 rounded-full bg-sol-50 px-3 py-1.5 text-sm font-medium text-sol-700 transition hover:bg-sol-100">
                      <TrendingUp className="size-3.5" /> {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
