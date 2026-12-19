import type { MetadataRoute } from "next";
import { isReviewEnvironment } from "@/lib/env";
import { store } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/conta", "/checkout", "/pedido", "/api"] },
    sitemap: isReviewEnvironment(process.env) ? undefined : `${store.url}/sitemap.xml`,
  };
}
