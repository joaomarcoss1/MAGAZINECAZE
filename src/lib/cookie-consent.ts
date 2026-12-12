export const cookiePolicyVersion = "2026-12-05.4";
export const visitorCookie = "caze-cookie-visitor";
export const consentMaxAgeSeconds = 180 * 24 * 60 * 60;
export const cookieConsentKey = "caze-preferencias-cookies";

export type ConsentChoice = { analytics: boolean; marketing: boolean };
export const onlyEssential: ConsentChoice = { analytics: false, marketing: false };

export function readConsent(value: string | null | undefined, now = Date.now()): ConsentChoice | null {
  if (!value) return null;
  try {
    const pref = JSON.parse(value);
    if (pref?.version !== cookiePolicyVersion || !Number.isFinite(pref.expires) || pref.expires <= now) return null;
    const choice = pref.choice;
    if (typeof choice?.analytics !== "boolean" || typeof choice.marketing !== "boolean" || Object.keys(choice).length !== 2) return null;
    return { analytics: choice.analytics, marketing: choice.marketing };
  } catch {
    return null;
  }
}

export function storeConsent(choice: ConsentChoice, now = Date.now()) {
  return JSON.stringify({ version: cookiePolicyVersion, expires: now + consentMaxAgeSeconds * 1000, choice });
}
