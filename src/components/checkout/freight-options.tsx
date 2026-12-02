"use client";

import { useState } from "react";
import { formatBRL } from "@/lib/format";

export type SelectedFreight = { id: string; priceCents: number };
type Quote = SelectedFreight & { name: string; carrier: string; days: number | null };
type Line = { id: string; variantId?: string; quantity: number };

export function FreightOptions({ items, cep, onSelect }: { items: Line[]; cep: string; onSelect?: (option: SelectedFreight) => void }) {
  const digits = cep.replace(/\D/g, "");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/frete", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cep: digits, items }),
      });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result)) throw new Error(result.error ?? "Frete indisponível.");
      setQuotes(result);
      if (!result.length) setError("Nenhuma entrega necessária.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Frete indisponível.");
      setQuotes([]);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2 text-sm">
      {quotes.length === 0 && <button type="button" onClick={load} disabled={pending || digits.length !== 8 || !items.length}
        className="rounded border px-3 py-2 font-medium disabled:opacity-50">{pending ? "Consultando…" : "Calcular frete"}</button>}
      {error && <p role="alert">{error}</p>}
      {quotes.length > 0 && <fieldset className="grid gap-2">
        <legend className="font-semibold">Opções de entrega</legend>
        {quotes.map((quote) => <label key={quote.id} className="flex items-center gap-2">
          {onSelect && <input type="radio" name="freight" value={quote.id} checked={selected === quote.id}
            onChange={() => { setSelected(quote.id); onSelect(quote); }} />}
          <span>{quote.carrier} · {quote.name} · {quote.priceCents === 0 ? "Grátis" : formatBRL(quote.priceCents)}
            {quote.days !== null && " · " + (quote.days === 1 ? "1 dia útil" : quote.days + " dias úteis")}</span>
        </label>)}
      </fieldset>}
    </div>
  );
}

export function FreightPreview({ items }: { items: Line[] }) {
  const [cep, setCep] = useState("");
  const signature = JSON.stringify(items);
  return (
    <section aria-label="Consultar entrega" className="space-y-2 rounded-xl border border-areia-200 p-3">
      <label className="grid gap-1 text-sm font-semibold">CEP para entrega
        <input className="rounded border px-2 py-1 font-normal" inputMode="numeric" value={cep}
          onChange={(event) => setCep(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="00000-000" />
      </label>
      <FreightOptions key={cep + signature} cep={cep} items={items} />
    </section>
  );
}
