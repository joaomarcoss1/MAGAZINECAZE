import { randomBytes } from "node:crypto";
import { pixelFramePolicy, pixelFrameScript } from "@/lib/analytics/pixel-frame";
import { pixelSettings } from "@/lib/analytics/pixels";

export function GET(request: Request) {
  const settings = pixelSettings();
  if (!settings || request.headers.get("host") !== settings.frameHost) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const nonce = randomBytes(16).toString("base64");
  return new Response(`<!doctype html><meta charset="utf-8"><title>Pixels de marketing</title><script nonce="${nonce}">${pixelFrameScript(settings)}</script>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": pixelFramePolicy(settings, nonce),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
