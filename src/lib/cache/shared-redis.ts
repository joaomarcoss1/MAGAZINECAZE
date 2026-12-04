import "server-only";
import { createHmac } from "node:crypto";
import type { ZodType } from "zod";

const timeoutMs = 400;
type Cache = "cep" | "freight";

function redisSettings() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export function isSharedCacheConfigured() {
  return Boolean(redisSettings());
}

async function command(settings: NonNullable<ReturnType<typeof redisSettings>>, args: (string | number)[]) {
  try {
    const response = await fetch(settings.url, {
      method: "POST", headers: { Authorization: "Bearer " + settings.token, "Content-Type": "application/json" },
      body: JSON.stringify(args), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return undefined;
    const body = await response.json();
    return body?.result as unknown;
  } catch {
    return undefined;
  }
}

export async function cachedRedis<T, F>(
  cache: Cache, input: unknown, ttl: number, schema: ZodType<T>, load: () => Promise<T | F>,
) {
  const settings = redisSettings();
  if (!settings) return { value: await load(), outcome: "bypass" } as const;
  const digest = createHmac("sha256", settings.token).update(JSON.stringify(input)).digest("hex");
  const key = "caze:cache:v1:" + cache + ":" + digest;
  const stored = await command(settings, ["GET", key]);
  if (typeof stored === "string") {
    try {
      const parsed = schema.safeParse(JSON.parse(stored));
      if (parsed.success) return { value: parsed.data, outcome: "hit" } as const;
    } catch {
      // Restabeleça uma entrada inválida a partir da fonte.
    }
  }
  const value = await load();
  if (stored === undefined) return { value, outcome: "unavailable" } as const;
  const validated = schema.safeParse(value);
  if (validated.success) await command(settings, ["SET", key, JSON.stringify(validated.data), "EX", ttl]);
  return { value, outcome: "miss" } as const;
}
