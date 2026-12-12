import { z } from "zod";

const secret = z.string().trim().min(1);
const pseudonym = z.string().trim().min(32);

export const ga4Env = z.object({
  GA4_MEASUREMENT_ID: z.string().trim().regex(/^G-[A-Z0-9]{4,20}$/),
  GA4_API_SECRET: secret,
  GA4_CLIENT_ID_SECRET: pseudonym,
});

export const metaConversionsEnv = z.object({
  META_PIXEL_ID: z.string().trim().regex(/^\d{5,30}$/),
  META_CONVERSIONS_TOKEN: secret,
  META_EXTERNAL_ID_SECRET: pseudonym,
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https$/ }),
});
