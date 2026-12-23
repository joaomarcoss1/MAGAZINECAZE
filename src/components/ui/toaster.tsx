"use client";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/format";

const icons = { success: CheckCircle2, info: Info, error: XCircle };
const tones = {
  success: "text-mandacaru-500",
  info: "text-brand-500",
  error: "text-coral-500",
};

export function Toaster() {
  const { toasts, dismiss, openCart } = useUI();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6"
    >
      {toasts.map((t) => {
        const tone = t.tone ?? "success";
        const I = icons[tone];
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm animate-slide-up items-start gap-3 rounded-2xl bg-ink-900/95 p-4 text-white shadow-[var(--shadow-lift)] backdrop-blur"
          >
            <I className={cn("mt-0.5 size-5 shrink-0", tones[tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && <p className="mt-0.5 truncate text-xs text-ink-200">{t.description}</p>}
            </div>
            {t.action === "cart" && (
              <button
                onClick={() => {
                  dismiss(t.id);
                  openCart();
                }}
                className="shrink-0 self-center rounded-lg bg-caja-400 px-3 py-1.5 text-xs font-bold text-ink-900 transition hover:bg-caja-300 active:scale-95"
              >
                Ver carrinho
              </button>
            )}
            <button onClick={() => dismiss(t.id)} aria-label="Fechar aviso" className="rounded-md p-0.5 text-ink-400 hover:text-white">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
