import { store } from "@/lib/config";
import { discountPercent, formatBRL, installments, pixPrice } from "@/lib/format";
import { cn } from "@/lib/format";

/** Preço com o real em destaque e centavos menores (padrão dos grandes marketplaces). */
export function PriceTag({ cents, className }: { cents: number; className?: string }) {
  const [int, dec] = formatBRL(cents).replace("R$", "").trim().split(",");
  return (
    <span className={cn("inline-flex items-start font-display font-extrabold leading-none tracking-tight text-ink-900", className)}>
      <span className="mr-0.5 mt-[0.18em] text-[0.5em] font-bold">R$</span>
      {int}
      <span className="mt-[0.12em] text-[0.5em]">,{dec}</span>
    </span>
  );
}

export function Price({
  priceCents,
  compareAtCents,
  size = "sm",
  catalogOnly = false,
}: {
  priceCents: number;
  compareAtCents?: number | null;
  size?: "sm" | "lg";
  catalogOnly?: boolean;
}) {
  const off = discountPercent(priceCents, compareAtCents);
  const inst = installments(priceCents, store.interestFreeInstallments);
  const lg = size === "lg";
  return (
    <div>
      {compareAtCents && off ? (
        <div className={cn("flex items-center gap-2", lg ? "text-sm" : "text-xs")}>
          <span className="text-ink-500 line-through">{formatBRL(compareAtCents)}</span>
          <span className="rounded bg-mandacaru-100 px-1.5 py-0.5 font-bold text-mandacaru-700">-{off}%</span>
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <PriceTag cents={priceCents} className={lg ? "text-[2.6rem]" : "text-[1.4rem]"} />
        {off && (
          <span className={cn("font-bold text-mandacaru-600", lg ? "text-lg" : "text-xs")}>{off}% OFF</span>
        )}
      </div>
      {!catalogOnly && <div className={cn("text-ink-500", lg ? "text-sm" : "text-xs")}>
        {inst.count > 1 ? (
          <>
            em <span className="font-semibold text-mandacaru-600">{inst.count}x {formatBRL(inst.value)} sem juros</span>
          </>
        ) : (
          "à vista no cartão"
        )}
      </div>}
      {!catalogOnly && <div className={cn("font-semibold text-mandacaru-600", lg ? "mt-1 text-sm" : "text-xs")}>
        {formatBRL(pixPrice(priceCents))} no Pix
      </div>}
    </div>
  );
}
