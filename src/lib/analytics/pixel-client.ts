"use client";

import { cookieConsentKey, readConsent } from "@/lib/cookie-consent";
import { z } from "zod";
import type { StorefrontEvent, StorefrontItem } from "@/lib/operations/storefront-events";
import { marketingEvent, pixelFramePath, pixelOrigins, type MarketingEvent } from "./pixels";

const origins = pixelOrigins(process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXT_PUBLIC_MARKETING_FRAME_ORIGIN);
let bridge: { element: HTMLIFrameElement; ready: boolean; pending: MarketingEvent[] } | undefined;

function marketingAllowed() {
  try {
    return readConsent(localStorage.getItem(cookieConsentKey))?.marketing === true;
  } catch {
    return false;
  }
}

function removeBridge() {
  if (!bridge || marketingAllowed()) return;
  bridge.element.remove();
  bridge = undefined;
  window.removeEventListener(cookieConsentKey, removeBridge);
  window.removeEventListener("storage", removeBridge);
}

function dispatchPixel(origin: string, event: MarketingEvent) {
  if (!marketingAllowed()) return;
  if (bridge) {
    if (bridge.ready) bridge.element.contentWindow?.postMessage(event, origin);
    else if (bridge.pending.length < 30) bridge.pending.push(event);
    return;
  }
  const element = document.createElement("iframe");
  element.src = origin + pixelFramePath;
  element.title = "Integração de marketing";
  element.hidden = true;
  element.referrerPolicy = "no-referrer";
  // The bridge is on a different host, so the vendors have no access to the shop document.
  element.sandbox.add("allow-scripts", "allow-same-origin");
  bridge = { element, ready: false, pending: [event] };
  element.addEventListener("load", () => {
    if (bridge?.element !== element || !marketingAllowed()) return;
    bridge.ready = true;
    for (const queued of bridge.pending) element.contentWindow?.postMessage(queued, origin);
    bridge.pending = [];
  }, { once: true });
  window.addEventListener(cookieConsentKey, removeBridge);
  window.addEventListener("storage", removeBridge);
  document.body.append(element);
}

export function requestMarketingPixel(event: StorefrontEvent, items: StorefrontItem[]) {
  if (!origins || window.location.origin !== origins.shop || !items.length || items.length > 30) return false;
  const frameOrigin = origins.frame;
  void fetch("/api/metricas/pixels", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, items }), keepalive: true,
  }).then(async (response) => {
    if (response.status !== 200) return;
    const parsed = marketingEvent.safeParse(await response.json());
    if (parsed.success) dispatchPixel(frameOrigin, parsed.data);
  }).catch(() => {});
  return true;
}

export function requestPurchasePixel(order: string) {
  if (!origins || window.location.origin !== origins.shop || !marketingAllowed()) return;
  const frameOrigin = origins.frame;
  void fetch("/api/metricas/pixels/compra", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order }), keepalive: true,
  }).then(async (response) => {
    if (response.status !== 200) return;
    const parsed = z.array(marketingEvent).max(2).safeParse(await response.json());
    if (parsed.success) {
      for (const message of parsed.data) {
        if (message.event === "purchase") dispatchPixel(frameOrigin, message);
      }
    }
  }).catch(() => {});
}
