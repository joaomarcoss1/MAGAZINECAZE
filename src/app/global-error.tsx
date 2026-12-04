"use client";

import NextError from "next/error";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    void import("@/lib/operations/sentry-browser").then(async ({ clientErrorReporting }) => {
      const sentry = await clientErrorReporting();
      sentry?.captureException(error);
    }).catch(() => {});
  }, [error]);

  return <html lang="pt-BR"><body><NextError statusCode={0} title="Não foi possível abrir esta página" /></body></html>;
}
