export function sentryIngestOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /\.ingest(?:\.[a-z]{2})?\.sentry\.io$/i.test(url.hostname)
      && !url.port && /^[a-f0-9]{32}$/i.test(url.username) && !url.password && !url.search && !url.hash
      && /^\/\d+$/.test(url.pathname) ? url.origin : null;
  } catch {
    return null;
  }
}
