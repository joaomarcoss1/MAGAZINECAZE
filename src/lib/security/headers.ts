import { localCatalogImageOrigin } from "../catalog/image-origins";
import { sentryIngestOrigin } from "../operations/error-dsn";
import { isProduction, isReviewEnvironment } from "../env";
import { pixelSettings } from "../analytics/pixels";

export function securityHeaders(env: NodeJS.ProcessEnv, card = false) {
  const turnstile = "https://challenges.cloudflare.com";
  const bunny = env.BUNNY_STREAM_LIBRARY_ID && env.BUNNY_STREAM_EMBED_KEY ? " https://player.mediadelivery.net" : "";
  const analytics = "https://va.vercel-scripts.com https://vitals.vercel-insights.com";
  const supabase = env.NEXT_PUBLIC_SUPABASE_URL ? new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
  const sentry = sentryIngestOrigin(env.NEXT_PUBLIC_SENTRY_DSN) ?? "";
  const pixels = pixelSettings(env)?.frame;
  const script = ["'self'", "'unsafe-inline'", turnstile, "https://va.vercel-scripts.com",
    ...(card ? ["https://sdk.mercadopago.com", "https://http2.mlstatic.com"] : []),
    ...(env.NODE_ENV === "development" ? ["'unsafe-eval'"] : [])];
  const directives = [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    [ "img-src 'self' data: blob:", localCatalogImageOrigin(env.NEXT_PUBLIC_SUPABASE_URL) ].filter(Boolean).join(" "),
    "font-src 'self'",
    `connect-src 'self' ${turnstile} ${analytics} ${sentry} https://viacep.com.br https://api.mercadopago.com ${supabase}${card ? " https://*.mercadopago.com https://*.mercadolibre.com https://*.mlstatic.com" : ""}`.trim(),
    `frame-src ${turnstile} https://www.mercadopago.com.br https://www.youtube-nocookie.com${bunny}${pixels ? " " + pixels : ""}${card ? " https:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  const headers = [
    { key: "Content-Security-Policy", value: directives.join("; ") },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
  if (isProduction(env)) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
  }
  if (isReviewEnvironment(env)) {
    headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
  }
  const revision = env.VERCEL_GIT_COMMIT_SHA || env.APP_RELEASE_SHA || "";
  if (/^[a-f0-9]{40}$/i.test(revision)) {
    headers.push({ key: "X-MagazineCaze-Revision", value: revision.toLowerCase() });
  }
  return headers;
}
