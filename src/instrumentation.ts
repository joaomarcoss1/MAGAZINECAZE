import type { Instrumentation } from "next";
import { validateEnv } from "./lib/env";
import { sentryIngestOrigin } from "./lib/operations/error-dsn";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") validateEnv(process.env);
  const dsn = process.env.SENTRY_DSN;
  if (!sentryIngestOrigin(dsn)) return;

  const [sentry, { keepErrorStack, errorDataCollection }] = await Promise.all([
    import("@sentry/nextjs"), import("./lib/operations/sentry-filter"),
  ]);
  sentry.init({ dsn, dataCollection: errorDataCollection, sendClientReports: false, tracesSampleRate: 0, maxBreadcrumbs: 0,
    beforeSend: keepErrorStack,
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!sentryIngestOrigin(process.env.SENTRY_DSN)) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
