"use client";

import { useEffect } from "react";
import { cookieConsentKey } from "@/lib/cookie-consent";
import type { StorefrontEvent } from "@/lib/operations/storefront-events";
import { trackStorefrontEvent } from "@/lib/operations/storefront-events-client";

export function StorefrontSignal({ event }: { event: StorefrontEvent }) {
  useEffect(() => {
    const report = () => trackStorefrontEvent(event);
    report();
    window.addEventListener(cookieConsentKey, report);
    return () => window.removeEventListener(cookieConsentKey, report);
  }, [event]);
  return null;
}
