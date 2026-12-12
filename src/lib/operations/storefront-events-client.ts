"use client";

import { cookieConsentKey, onlyEssential, readConsent, type ConsentChoice } from "@/lib/cookie-consent";
import type { StorefrontEvent, StorefrontItem } from "./storefront-events";

export function trackStorefrontEvent(event: StorefrontEvent, items: StorefrontItem[], sent: ConsentChoice = onlyEssential): ConsentChoice {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || typeof window === "undefined") return sent;
  let choice: ConsentChoice | null;
  try {
    choice = readConsent(localStorage.getItem(cookieConsentKey));
  } catch {
    return sent;
  }
  if (!choice) return sent;
  if (choice.analytics && !sent.analytics) {
    void fetch("/api/metricas/eventos", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, ...(items.length <= 30 ? { items } : {}) }), keepalive: true,
    }).catch(() => {});
  }
  const marketing = choice.marketing && !sent.marketing && Boolean(process.env.NEXT_PUBLIC_MARKETING_FRAME_ORIGIN)
    && items.length > 0 && items.length <= 30;
  if (marketing) {
    void import("@/lib/analytics/pixel-client").then(({ requestMarketingPixel }) => requestMarketingPixel(event, items)).catch(() => {});
  }
  return {
    analytics: sent.analytics || choice.analytics,
    marketing: sent.marketing || marketing,
  };
}
