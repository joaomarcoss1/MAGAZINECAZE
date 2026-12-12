"use client";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function SearchBar({ className }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ term: string; rows: { kind: string; slug: string; title: string }[] }>({ term: "", rows: [] });
  const [open, setOpen] = useState(false);
  const term = q.trim();
  useEffect(() => {
    if (!open || term.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/catalogo/sugestoes?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const rows = response.ok ? await response.json() : [];
        if (!controller.signal.aborted) setResults({ term, rows });
      } catch { /* Busca principal continua disponível. */ }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, term]);

  return (
    <form
      role="search"
      className={`relative ${className ?? ""}`}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        router.push(term ? `/produtos?q=${encodeURIComponent(term)}` : "/produtos");
      }}
    >
      <div className="flex h-11 w-full items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 focus-within:ring-4 focus-within:ring-caja-300">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          maxLength={120}
          type="search"
          placeholder="Busque por ENEM, concursos, e-books, cursos..."
          aria-label="Buscar produtos"
          className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="flex h-full w-12 items-center justify-center bg-caja-400 text-ink-900 transition hover:bg-caja-500"
        >
          <Search className="size-5" />
        </button>
      </div>
      {open && results.term === term && results.rows.length > 0 && (
        <ul aria-label="Sugestões de busca" className="absolute inset-x-0 top-full z-50 mt-1 rounded-xl border border-areia-200 bg-white p-2 text-sm text-ink-900 shadow-lg">
          {results.rows.map((row) => <li key={row.kind + row.slug}>
            <Link onClick={() => setOpen(false)} className="block rounded-lg p-2 hover:bg-areia-100"
              href={`/${row.kind === "category" ? "categoria" : "produto"}/${encodeURIComponent(row.slug)}`}>
              {row.title}{row.kind === "category" && <span className="ml-2 text-xs text-ink-500">Categoria</span>}
            </Link>
          </li>)}
        </ul>
      )}
    </form>
  );
}
