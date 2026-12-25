"use client";

import { useState } from "react";
import Link from "next/link";

/** Inscrição para receber um único e-mail quando as compras abrirem. */
export function LaunchNotify({ source, className }: { source: "carrinho" | "checkout" | "produto"; className?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setState("sending");
    const res = await fetch("/api/avise-me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: data.get("email"), source, site: data.get("site") || undefined }),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    const body = await res?.json().catch(() => null);
    setMessage(res?.status === 429 ? "Muitas tentativas. Aguarde um minuto." : body?.error ?? "Não foi possível registrar agora.");
    setState("error");
  }

  if (state === "done") {
    return <p role="status" className={className}>Pronto. Avisaremos por e-mail assim que as compras abrirem.</p>;
  }
  return (
    <form onSubmit={submit} className={className} aria-label="Avisar quando as compras abrirem">
      <label htmlFor={`avise-${source}`} className="text-sm font-semibold text-ink-900">Quer um aviso quando as compras abrirem?</label>
      <div className="mt-2 flex gap-2">
        <input id={`avise-${source}`} name="email" type="email" required autoComplete="email" placeholder="seu@email.com"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-areia-300 bg-white px-3 text-sm" />
        <input name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <button disabled={state === "sending"} className="min-h-11 shrink-0 rounded-lg bg-brand-900 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
          {state === "sending" ? "Enviando…" : "Avise-me"}
        </button>
      </div>
      {state === "error" && <p role="alert" className="mt-2 text-sm text-coral-600">{message}</p>}
      <p className="mt-2 text-xs text-ink-600">Um único e-mail, sem propaganda. Veja a <Link href="/ajuda/privacidade" className="underline">política de privacidade</Link>.</p>
    </form>
  );
}
