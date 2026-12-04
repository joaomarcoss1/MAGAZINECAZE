"use client";

import { cookieConsentKey, readConsent } from "@/lib/cookie-consent";
import type { StorefrontEvent } from "./storefront-events";

export function trackStorefrontEvent(event: StorefrontEvent) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || typeof window === "undefined") return;
  try {
    if (!readConsent(localStorage.getItem(cookieConsentKey))?.analytics) return;
  } catch {
    return;
  }
  void fetch("/api/metricas/eventos", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event }), keepalive: true,
  }).catch(() => {});
}
