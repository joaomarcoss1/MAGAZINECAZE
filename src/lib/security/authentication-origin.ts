export function authenticationOrigin(request: Request): URL | null {
  const value = request.headers.get("origin");
  if (!value || !URL.canParse(value)) return null;
  const source = new URL(value);
  if (!["https:", "http:"].includes(source.protocol) || source.origin !== value
    || source.host !== request.headers.get("host")) return null;
  return source;
}
