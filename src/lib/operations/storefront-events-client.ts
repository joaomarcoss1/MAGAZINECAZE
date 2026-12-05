"use client";

import { cookieConsentKey, readConsent } from "@/lib/cookie-consent";
import type { StorefrontEvent, StorefrontItem } from "./storefront-events";

export function trackStorefrontEvent(event: StorefrontEvent, items: StorefrontItem[]) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || typeof window === "undefined") return false;
  try {
    if (!readConsent(localStorage.getItem(cookieConsentKey))?.analytics) return false;
  } catch {
    return false;
  }
  void fetch("/api/metricas/eventos", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, ...(items.length <= 30 ? { items } : {}) }), keepalive: true,
  }).catch(() => {});
  return true;
}
