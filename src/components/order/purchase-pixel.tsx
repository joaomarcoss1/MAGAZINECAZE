"use client";

import { useEffect } from "react";
import { requestPurchasePixel } from "@/lib/analytics/pixel-client";

export function PurchasePixel({ orderId }: { orderId: string }) {
  useEffect(() => requestPurchasePixel(orderId), [orderId]);
  return null;
}
