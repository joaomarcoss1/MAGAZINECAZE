import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3210";

const pilotEmail = process.env.E2E_CHECKOUT_PILOT_EMAIL ?? "";
const databaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (databaseUrl && !["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname)) {
  throw new Error("Os testes E2E só podem usar um Supabase local.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    {
      name: "webkit-mobile",
      use: devices["iPhone 13"],
      testMatch: /\/(?:accessibility|checkout|cookie-consent|account-auth)\.spec\.ts$/,
    },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3210",
    url: baseURL,
    timeout: 60_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: databaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
      MERCADOPAGO_ACCESS_TOKEN: "",
      MERCADOPAGO_WEBHOOK_SECRET: "",
      CHECKOUT_ACCESS_MODE: pilotEmail ? "pilot" : "open",
      CHECKOUT_PILOT_EMAILS: pilotEmail,
      CRON_SECRET: "caze-test-cron",
      GA4_PURCHASE_ENABLED: "0",
      GA4_FUNNEL_ENABLED: "0",
      META_CONVERSIONS_ENABLED: "0",
      META_BROWSER_PIXEL_ENABLED: "0",
      TIKTOK_BROWSER_PIXEL_ENABLED: "0",
      MELHOR_ENVIO_WEBHOOK_SECRET: "melhor-envio-webhook-e2e",
      MELHOR_ENVIO_SANDBOX: "1",
      PRIVACY_ACCOUNT_DELETION_ENABLED: "1",
      CART_RECOVERY_EMAIL_ENABLED: "1",
      CART_RECOVERY_WHATSAPP_ENABLED: "1",
    },
  },
});
