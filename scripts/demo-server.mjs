import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout } from "node:timers/promises";

export async function withDemoServer(run) {
  const listener = createServer();
  const listening = once(listener, "listening");
  listener.listen(0, "127.0.0.1");
  await listening;
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  const origin = "http://127.0.0.1:" + port;
  const env = {
    ...process.env, APP_ENV: "test", VERCEL_ENV: "", NEXT_PUBLIC_SITE_URL: origin,
    NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "",
    MERCADOPAGO_ACCESS_TOKEN: "", MERCADOPAGO_WEBHOOK_SECRET: "", MERCADOPAGO_WEBHOOK_QUEUE_ENABLED: "0",
    NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: "", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "", TURNSTILE_SECRET_KEY: "",
    UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "",
    SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "",
    NEXT_PUBLIC_FREIGHT_MODE: "", CHECKOUT_BLOCKED_EMAIL_DOMAINS: "",
    CHECKOUT_ACCESS_MODE: "open", CHECKOUT_PILOT_EMAILS: "",
    GA4_PURCHASE_ENABLED: "0", GA4_FUNNEL_ENABLED: "0", META_CONVERSIONS_ENABLED: "0",
    META_BROWSER_PIXEL_ENABLED: "0", TIKTOK_BROWSER_PIXEL_ENABLED: "0",
  };
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env, stdio: "inherit", windowsHide: true,
  });
  try {
    await once(next, "spawn");
    for (let attempt = 0; attempt < 80 && next.exitCode === null; attempt++) {
      const response = await fetch(origin + "/", { redirect: "manual", signal: AbortSignal.timeout(1200) }).catch(() => null);
      if (response?.ok && (await response.text()).includes("Modo demonstração")) return await run(origin, port);
      await setTimeout(250);
    }
    throw new Error("Loja de demonstração indisponível. Execute npm run build e tente novamente.");
  } finally {
    if (next.exitCode === null) {
      const stopped = once(next, "exit");
      next.kill();
      await stopped;
    }
  }
}
