"use client";
import { useState } from "react";
import { MapPin, Truck } from "lucide-react";
import { store } from "@/lib/config";
import { formatBRL } from "@/lib/format";
import { FLAT_SHIPPING_CENTS } from "@/lib/shipping";

/** Prazo estimado por região (1º dígito do CEP). Próximo passo: Melhor Envio/Correios. */
const regions: Record<string, { uf: string; days: [number, number] }> = {
  "4": { uf: "BA/SE", days: [3, 6] },
  "5": { uf: "PE/AL/PB/RN", days: [2, 5] },
  "6": { uf: "CE/PI/MA e Norte", days: [1, 4] },
  "7": { uf: "DF/GO/TO/MT/MS/RO/AC", days: [5, 9] },
  "8": { uf: "PR/SC", days: [6, 10] },
  "9": { uf: "RS", days: [7, 11] },
  "3": { uf: "MG", days: [5, 8] },
  "2": { uf: "RJ/ES", days: [5, 9] },
  "1": { uf: "SP (interior)", days: [5, 8] },
  "0": { uf: "SP (capital)", days: [4, 7] },
};

function addBusinessDays(n: number) {
  const d = new Date();
  while (n > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) n--;
  }
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
}

export function ShippingEstimator({ priceCents }: { priceCents: number }) {
  const [cep, setCep] = useState("");
  const [result, setResult] = useState<{ uf: string; from: string; to: string } | null>(null);
  const [error, setError] = useState("");
  const free = priceCents >= store.freeShippingFromCents;

  const calc = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return setError("Digite um CEP com 8 números");
    const r = regions[digits[0]];
    setError("");
    setResult({ uf: r.uf, from: addBusinessDays(r.days[0]), to: addBusinessDays(r.days[1]) });
  };

  return (
    <div className="mt-5 rounded-xl border border-areia-200 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-ink-900"><Truck className="size-4.5 text-brand-500" /> Calcular frete e prazo</p>
      <form onSubmit={calc} className="mt-2.5 flex gap-2">
        <input
          inputMode="numeric"
          value={cep}
          onChange={(e) => setCep(e.target.value.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2"))}
          placeholder="00000-000"
          aria-label="CEP"
          className="h-10 w-full rounded-lg border border-areia-300 px-3 text-sm focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
        <button className="h-10 shrink-0 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white transition hover:bg-brand-800 active:scale-95">OK</button>
      </form>
      {error && <p className="mt-2 text-xs text-coral-600">{error}</p>}
      {result && (
        <div className="mt-3 flex animate-fade-up items-start gap-2 rounded-lg bg-mandacaru-50 p-3 text-sm">
          <MapPin className="mt-0.5 size-4 shrink-0 text-mandacaru-600" />
          <p className="text-ink-700">
            <strong className={free ? "text-mandacaru-700" : ""}>{free ? "Frete grátis" : formatBRL(FLAT_SHIPPING_CENTS)}</strong> para {result.uf}. Chega entre{" "}
            <strong>{result.from}</strong> e <strong>{result.to}</strong>.
          </p>
        </div>
      )}
    </div>
  );
}
