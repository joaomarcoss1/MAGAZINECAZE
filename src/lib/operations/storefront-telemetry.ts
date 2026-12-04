const publicPage = /^\/(?:produtos|(?:produto|categoria)\/[a-z0-9][a-z0-9-]{0,200})\/?$/i;

export function storefrontTelemetryUrl(value: string, origin: string) {
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || (url.pathname !== "/" && !publicPage.test(url.pathname))) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}
