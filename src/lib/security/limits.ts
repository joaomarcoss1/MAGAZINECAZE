import { createHash, createHmac } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { isProduction, redisCredentials } from "../env";

const limits = { privacy: 10, unsubscribe: 10, consent: 20, "analytics-visit": 45, "marketing-pixel": 45, freight: 20, checkout: 20, "checkout-cpf": 6, "checkout-card": 4, pedidos: 120, license: 120, download: 30, login: 15, cadastro: 8, busca: 90, produtos: 60, "avise-me": 5 };
type Scope = keyof typeof limits;
const windowSeconds = 60;
const increment = "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return {n, redis.call('TTL', KEYS[1])}";

/** failOpen: em leituras públicas (busca, vitrine), uma falha do Redis não derruba a página; só o abuso é barrado. */
export async function limitRequest(request: Request, scope: Scope, sensitiveKey?: string, failOpen = false) {
  const unavailable = () => failOpen ? null : unavailableResponse();
  const { url, token } = redisCredentials(process.env);
  if (!url || !token) return isProduction(process.env) ? unavailable() : null;
  const source = process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "x-real-ip";
  const address = request.headers.get(source)?.split(",")[0].trim() ?? "";
  const identifier = isIP(address) ? address : "desconhecido";
  const hash = sensitiveKey ? createHmac("sha256", token).update(sensitiveKey).digest("hex") : createHash("sha256").update(identifier).digest("hex");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", increment, 1, `caze:${scope}:${hash}`, windowSeconds]),
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    if (!response.ok) return unavailable();
    const { result } = await response.json();
    if (!Array.isArray(result) || result.length !== 2 || !result.every(Number.isInteger)
      || result[0] < 1 || result[1] < 0) return unavailable();
    if (result[0] <= limits[scope]) return null;
    return NextResponse.json({ error: "Muitas tentativas. Aguarde e tente novamente." }, {
      status: 429,
      headers: { "Retry-After": String(Math.max(1, result[1])), "Cache-Control": "no-store" },
    });
  } catch {
    return unavailable();
  }
}

function unavailableResponse() {
  return NextResponse.json({ error: "Serviço temporariamente indisponível. Tente novamente." }, {
    status: 503, headers: { "Retry-After": "5", "Cache-Control": "no-store" },
  });
}
