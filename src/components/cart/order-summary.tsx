import { store } from "@/lib/config";
import { formatBRL, installments, pixPrice } from "@/lib/format";

export function OrderSummary({
  subtotal,
  savings,
  shipping,
  paymentMethod,
  shippingPending = false,
  paymentsPaused = false,
  children,
}: {
  subtotal: number;
  savings: number;
  shipping: number | null;
  paymentMethod?: "pix" | "card";
  shippingPending?: boolean;
  /** Sem meio de pagamento ativo: não anuncia Pix nem parcelas. */
  paymentsPaused?: boolean;
  children?: React.ReactNode;
}) {
  const cardTotal = subtotal + (shipping ?? 0);
  const pixTotal = pixPrice(subtotal) + (shipping ?? 0);
  const total = paymentMethod === "pix" ? pixTotal : cardTotal;
  const inst = installments(cardTotal, store.interestFreeInstallments);
  return (
    <div className="rounded-2xl border border-areia-200 bg-white p-6 shadow-[var(--shadow-card)]">
      <h2 className="text-lg font-extrabold">Resumo do pedido</h2>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-500">Subtotal</dt>
          <dd className="font-semibold">{formatBRL(subtotal)}</dd>
        </div>
        {savings > 0 && (
          <div className="flex justify-between text-mandacaru-600">
            <dt>Você está economizando</dt>
            <dd className="font-semibold">-{formatBRL(savings)}</dd>
          </div>
        )}
        {shippingPending && <div className="flex justify-between"><dt>Frete</dt><dd>A calcular</dd></div>}
        {shipping !== null && (
          <div className="flex justify-between">
            <dt className="text-ink-500">Frete</dt>
            <dd className="font-semibold">{shipping === 0 ? <span className="text-mandacaru-600">Grátis</span> : formatBRL(shipping)}</dd>
          </div>
        )}
        {paymentMethod === "pix" && !shippingPending && <div className="flex justify-between text-mandacaru-600">
          <dt>Desconto no Pix</dt><dd>-{formatBRL(subtotal - pixPrice(subtotal))}</dd>
        </div>}
        <div className="flex justify-between border-t border-areia-200 pt-3 text-base">
          <dt className="font-bold">Total</dt>
          <dd className="font-display text-xl font-extrabold">{shippingPending ? "A calcular" : formatBRL(total)}</dd>
        </div>
        {!shippingPending && !paymentsPaused && paymentMethod !== "pix" && inst.count > 1 &&
          <div className="text-right text-xs text-ink-500">Até {inst.count}x sem juros. Confira as parcelas no pagamento.</div>}
        {!shippingPending && !paymentsPaused && !paymentMethod && <div className="rounded-lg bg-mandacaru-50 p-2.5 text-center text-sm font-semibold text-mandacaru-700">
          {formatBRL(pixTotal)} no Pix
        </div>}
      </dl>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
