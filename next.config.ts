import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

import { validateEnv } from "./src/lib/env";

import { imageRemotePatterns } from "./src/lib/catalog/image-origins";
import { securityHeaders } from "./src/lib/security/headers";
import { pixelSettings } from "./src/lib/analytics/pixels";

validateEnv(process.env);

const nextConfig: NextConfig = {
  images: {
    remotePatterns: imageRemotePatterns(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_CATALOG_IMAGE_ORIGINS),
    formats: ["image/avif", "image/webp"],
    maximumRedirects: 0,
  },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  poweredByHeader: false,
  async redirects() {
    const pixels = pixelSettings();
    return pixels ? [{
      source: "/:path((?!integracoes/pixels$).*)",
      has: [{ type: "host", value: pixels.frameHost.replaceAll(".", "\\.") }],
      destination: pixels.shop + "/:path",
      permanent: false,
    }] : [];
  },
  async headers() {
    return [
      {
        source: "/:path((?!integracoes/pixels$).*)",
        headers: securityHeaders(process.env),
      },
      { source: "/pedido/:id/cartao", headers: securityHeaders(process.env, true) },
    ];
  },
};

const sentry = process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT;
export default sentry ? withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT, authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
}) : nextConfig;
