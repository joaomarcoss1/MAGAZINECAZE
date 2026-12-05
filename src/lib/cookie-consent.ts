import { z } from "zod";

export const cookiePolicyVersion = "2026-12-05.2";
export const visitorCookie = "caze-cookie-visitor";
export const consentMaxAgeSeconds = 180 * 24 * 60 * 60;
export const cookieConsentKey = "caze-preferencias-cookies";

export const consentChoice = z.object({ analytics: z.boolean(), marketing: z.boolean() }).strict();
export type ConsentChoice = z.infer<typeof consentChoice>;
export const onlyEssential: ConsentChoice = { analytics: false, marketing: false };
const pref = z.object({ version: z.literal(cookiePolicyVersion), expires: z.number(), choice: consentChoice });

export function readConsent(value: string | null | undefined, now = Date.now()): ConsentChoice | null {
  if (!value) return null;
  try {
    const parsed = pref.safeParse(JSON.parse(value));
    return parsed.success && parsed.data.expires > now ? parsed.data.choice : null;
  } catch {
    return null;
  }
}

export function storeConsent(choice: ConsentChoice, now = Date.now()) {
  return JSON.stringify({ version: cookiePolicyVersion, expires: now + consentMaxAgeSeconds * 1000, choice });
}
