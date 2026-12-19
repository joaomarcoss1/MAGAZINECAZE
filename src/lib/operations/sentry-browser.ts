import { cookieConsentKey, readConsent } from "@/lib/cookie-consent";
import { sentryIngestOrigin } from "./error-dsn";
import { errorDataCollection, keepErrorStack } from "./sentry-filter";

const allowed = () => {
  try { return Boolean(readConsent(window.localStorage.getItem(cookieConsentKey))?.analytics); }
  catch { return false; }
};

let started: Promise<typeof import("@sentry/nextjs")> | undefined;

export function clientErrorReporting() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!sentryIngestOrigin(dsn) || !allowed()) return null;
  return started ??= import("@sentry/nextjs").then((sentry) => {
    sentry.init({ dsn, dataCollection: errorDataCollection, sendClientReports: false, tracesSampleRate: 0, maxBreadcrumbs: 0,
      beforeSend: (event) => allowed() ? keepErrorStack(event) : null,
    });
    return sentry;
  });
}
