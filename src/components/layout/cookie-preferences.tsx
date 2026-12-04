"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { storefrontTelemetryUrl } from "@/lib/operations/storefront-telemetry";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { campaign } from "@/lib/campaign";
import { affiliateCode } from "@/lib/affiliate";
import { Button } from "@/components/ui/button";
import { cookieConsentKey, onlyEssential, readConsent, storeConsent, type ConsentChoice } from "@/lib/cookie-consent";

let sessionChoice: string | null = null;

function snapshot() {
  try { return localStorage.getItem(cookieConsentKey) ?? sessionChoice; }
  catch { return sessionChoice; }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(cookieConsentKey, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(cookieConsentKey, update);
  };
}

function persist(choice: ConsentChoice) {
  sessionChoice = storeConsent(choice);
  try { localStorage.setItem(cookieConsentKey, sessionChoice); } catch {}
  window.dispatchEvent(new Event(cookieConsentKey));
}

function filterPublicMetric<T extends { url: string }>(event: T): T | null {
  if (!readConsent(snapshot())?.analytics) return null;
  const url = storefrontTelemetryUrl(event.url, window.location.origin);
  return url ? { ...event, url } : null;
}

export function CookiePreferences() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => undefined);
  const saved = readConsent(raw);
  const marketing = Boolean(saved?.marketing);
  const path = usePathname();

  useEffect(() => {
    if (!saved?.analytics || !process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    void import("@/lib/operations/sentry-browser").then(({ clientErrorReporting }) => clientErrorReporting()).catch(() => {});
  }, [saved?.analytics]);

  useEffect(() => {
    if (!saved?.analytics || !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      (path !== "/" && !["/produto", "/produtos", "/categoria", "/carrinho", "/checkout"]
        .some((section) => path === section || path.startsWith(section + "/")))) return;
    void fetch("/api/metricas/visita", { method: "POST", keepalive: true }).catch(() => {});
  }, [saved?.analytics, path]);

  useEffect(() => {
    if (!marketing || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const params = new URLSearchParams(window.location.search);
    const tags = campaign.safeParse({
      source: params.get("utm_source"), medium: params.get("utm_medium") ?? undefined, name: params.get("utm_campaign") ?? undefined,
    });
    if (tags.success && !path.startsWith("/admin")) {
      void fetch("/api/origem/atribuir", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(tags.data), keepalive: true,
      }).catch(() => {});
    }
    const code = affiliateCode.safeParse(params.get("ref"));
    if (!code.success) return;
    void fetch("/api/afiliados/atribuir", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code.data }), keepalive: true,
    }).catch(() => {});
  }, [marketing, path]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ConsentChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const visible = open || (raw !== undefined && !saved);

  async function save(choice: ConsentChoice) {
    setBusy(true);
    setError("");
    const previous = saved ?? onlyEssential;
    const retained = { analytics: previous.analytics && choice.analytics, marketing: previous.marketing && choice.marketing };
    if (retained.analytics !== previous.analytics || retained.marketing !== previous.marketing || (!choice.analytics && !choice.marketing)) {
      persist(retained);
      setOpen(true);
    }
    try {
      const response = await fetch("/api/preferencias/cookies", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(choice),
      });
      if (!response.ok) throw new Error();
      persist(choice);
      setOpen(false);
      setDraft(null);
    } catch {
      setError("Não foi possível registrar a escolha. Tente novamente. Cookies opcionais desativados continuam desativados.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {saved?.analytics && process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED === "1" && <Analytics beforeSend={filterPublicMetric} />}
      {saved?.analytics && process.env.NEXT_PUBLIC_VERCEL_SPEED_INSIGHTS_ENABLED === "1" && <SpeedInsights beforeSend={filterPublicMetric} />}
      <button type="button" className="underline hover:text-caja-300" onClick={() => { setOpen(true); setDraft(saved ?? onlyEssential); }}>
        Gerenciar cookies
      </button>
      {visible && (
        <section aria-label="Preferências de cookies"
          className="fixed bottom-3 left-3 right-3 z-50 max-w-lg space-y-3 rounded-2xl border border-areia-200 bg-white p-4 text-sm text-ink-900 shadow-xl sm:right-auto">
          <h2 className="text-lg font-bold">Preferências de cookies</h2>
          <p>Usamos cookies necessários para login, carrinho e segurança. As métricas medem visitas, etapas do carrinho, compras e desempenho e ajudam a diagnosticar erros da aplicação. Cookies de marketing registram indicações de afiliados e campanhas da loja. Você pode ajustar a escolha pelo rodapé.</p>
          <Link href="/ajuda/privacidade" className="font-semibold text-brand-700 underline">Como usamos seus dados</Link>
          {draft && (
            <fieldset disabled={busy} className="grid gap-2 rounded-xl border border-areia-200 p-3">
              <legend className="px-1 font-semibold">Cookies opcionais</legend>
              <label className="flex gap-2"><input type="checkbox" checked={draft.analytics} onChange={(event) => setDraft({ ...draft, analytics: event.target.checked })} /> Métricas de uso</label>
              <label className="flex gap-2"><input type="checkbox" checked={draft.marketing} onChange={(event) => setDraft({ ...draft, marketing: event.target.checked })} /> Marketing</label>
            </fieldset>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => save(onlyEssential)}>Só necessários</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => save({ analytics: true, marketing: true })}>Aceitar opcionais</Button>
            {draft ? <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => save(draft)}>Salvar preferências</Button> :
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setDraft(saved ?? onlyEssential)}>Configurar</Button>}
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
    </>
  );
}
