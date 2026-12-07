import "server-only";
import { metric } from "@vercel/functions";
import type { PaymentMethod } from "@/lib/orders/types";

export type PaymentTrace = {
  orderId?: string;
  method?: PaymentMethod;
  replay?: boolean;
  access?: "paused" | "invitation_required";
};

type Stage = "checkout" | "card";
const accessStatus = { paused: 503, invitation_required: 403 };

function outcomeFor(status: number) {
  if (status < 300) return "accepted";
  if (status === 429) return "throttled";
  if (status === 409) return "conflict";
  if (status >= 500) return "error";
  return "rejected";
}

export async function observePaymentResponse(
  stage: Stage, handle: (trace: PaymentTrace) => Promise<Response>,
) {
  const trace: PaymentTrace = stage === "card" ? { method: "card" } : {};
  const startedAt = performance.now();
  let status = 500;

  try {
    const response = await handle(trace);
    status = response.status;
    return response;
  } finally {
    const durationMs = Math.round(performance.now() - startedAt);
    const outcome = trace.access && accessStatus[trace.access] === status ? trace.access : outcomeFor(status);
    const method = trace.method ?? "unknown";
    metric("payment.checkout_ms", durationMs, { stage, outcome, method });
    if (trace.orderId || outcome === "error") {
      const entry = JSON.stringify({
        event: "payment.checkout", stage, outcome, method, status, durationMs,
        orderId: trace.orderId ?? null, replay: trace.replay ?? false,
      });
      if (status >= 500) console.error(entry);
      else console.info(entry);
    }
  }
}
