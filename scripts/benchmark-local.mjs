import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout } from "node:timers/promises";

const [k6 = "k6", mode] = process.argv.slice(2);
const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const port = listener.address().port;
await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));

const env = {
  ...process.env, APP_ENV: "test", VERCEL_ENV: "", NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:" + port,
  NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "",
  MERCADOPAGO_ACCESS_TOKEN: "", MERCADOPAGO_WEBHOOK_SECRET: "", MERCADOPAGO_WEBHOOK_QUEUE_ENABLED: "0",
  NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: "", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "", TURNSTILE_SECRET_KEY: "",
  UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", SENTRY_DSN: "",
  NEXT_PUBLIC_FREIGHT_MODE: "", CHECKOUT_BLOCKED_EMAIL_DOMAINS: "",
};
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  env, stdio: "inherit", windowsHide: true,
});
try {
  await once(next, "spawn");
  const url = env.NEXT_PUBLIC_SITE_URL + "/";
  let ready = false;
  for (let attempt = 0; attempt < 80 && next.exitCode === null; attempt++) {
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(1200) }).catch(() => null);
    if (response?.ok && (await response.text()).includes("Modo demonstração")) { ready = true; break; }
    await setTimeout(250);
  }
  if (!ready) throw new Error("Loja de demonstração indisponível. Execute npm run build e tente novamente.");
  const benchmarkEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("K6_")));
  const benchmark = spawn(k6, ["run", "--no-usage-report", "--env", "CAZE_LOCAL_PORT=" + port, "--env", "CAZE_BENCH_SMOKE=" + (mode === "--smoke" ? "1" : "0"),
    "scripts/benchmark-http.k6.js"], { env: benchmarkEnv, stdio: "inherit", windowsHide: true });
  const [status] = await once(benchmark, "exit");
  process.exitCode = status ?? 1;
} finally {
  if (next.exitCode === null) next.kill();
}
