"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { cookieConsentKey, onlyEssential } from "@/lib/cookie-consent";
import type { StorefrontEvent, StorefrontItem } from "@/lib/operations/storefront-events";
import { trackStorefrontEvent } from "@/lib/operations/storefront-events-client";

export function StorefrontSignal({ event, items }: { event: StorefrontEvent; items: StorefrontItem[] }) {
  const sent = useRef(onlyEssential);
  const report = useEffectEvent(() => {
    sent.current = trackStorefrontEvent(event, items, sent.current);
  });
  useEffect(() => {
    const onConsent = () => report();
    onConsent();
    window.addEventListener(cookieConsentKey, onConsent);
    return () => window.removeEventListener(cookieConsentKey, onConsent);
  }, []);
  return null;
}
