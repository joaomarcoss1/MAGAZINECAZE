"use client";

import { CardPayment, initMercadoPago, StatusScreen } from "@mercadopago/sdk-react";
import { useMemo, useState } from "react";
import type { Order } from "@/lib/orders/types";

const key = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY;
if (key) initMercadoPago(key, { locale: "pt-BR" });

type Result = { paymentId: string; challenge?: Order["cardChallenge"] };
export function CardBrick({ id, total, maxInstallments, initial }: {
  id: string; total: number; maxInstallments: number; initial: Result | null;
}) {
  const [result, setResult] = useState(initial);
  const [error, setError] = useState("");
  const initialization = useMemo(() => ({ amount: total / 100 }), [total]);
  const customization = useMemo(() => ({ paymentMethods: { maxInstallments } }), [maxInstallments]);
  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-coral-700">{error}</p>}
      {result ? <StatusScreen initialization={{
        paymentId: result.paymentId, additionalInfo: result.challenge ?? undefined,
      }} onError={() => setError("Não foi possível exibir o status. Acompanhe o pedido antes de tentar outro pagamento.")} /> :
        <CardPayment initialization={initialization} customization={customization}
          onError={() => setError("Não foi possível carregar o cartão. Volte ao checkout para escolher o pagamento externo.")}
          onSubmit={async ({ token, payment_method_id, issuer_id, installments }) => {
            setError("");
            try {
              const response = await fetch(`/api/checkout/cartao/${id}`, { method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, payment_method_id, issuer_id: issuer_id ? String(issuer_id) : undefined, installments }),
              });
              const value = await response.json();
              if (!response.ok) throw new Error(value.error ?? "Pagamento indisponível.");
              setResult(value);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Pagamento indisponível.");
              throw e;
            }
          }} />}
    </div>
  );
}
