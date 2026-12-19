import { z } from "zod";

const url = z.url({ protocol: /^https?$/ });
const https = z.url({ protocol: /^https$/ });
const localHosts = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "[::]"];
const hostedOrigin = https.refine((value) => {
  if (!URL.canParse(value)) return false;
  const address = new URL(value);
  return !address.username && !address.password && address.pathname === "/" && !address.search && !address.hash &&
    !localHosts.includes(address.hostname) && !address.hostname.endsWith(".localhost");
});
const key = z.string().trim().min(1);
const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: url,
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
});
const cnpjPattern = /^[A-Z0-9]{12}\d{2}$/;

export function normalizedCnpj(value: unknown) {
  return typeof value === "string" ? value.replace(/[./\s-]/g, "").toUpperCase() : "";
}

export function allowsProductionFiscal(env: NodeJS.ProcessEnv) {
  return env.APP_ENV !== "staging" && (env.VERCEL_ENV ? env.VERCEL_ENV === "production" : isProduction(env));
}

const companySchema = z.object({
  NEXT_PUBLIC_COMPANY_LEGAL_NAME: key,
  NEXT_PUBLIC_COMPANY_CNPJ: z.string().transform(normalizedCnpj)
    .pipe(z.string().regex(cnpjPattern)).refine((value) => !/^(\d)\1{13}$/.test(value)),
  NEXT_PUBLIC_COMPANY_ADDRESS: key,
  NEXT_PUBLIC_SUPPORT_EMAIL: z.email(),
  NEXT_PUBLIC_SUPPORT_WHATSAPP: z.string().regex(/^55\d{10,11}$/).optional(),
});
const protectionSchema = z.object({
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: key,
  TURNSTILE_SECRET_KEY: key,
  UPSTASH_REDIS_REST_URL: https,
  UPSTASH_REDIS_REST_TOKEN: key,
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: key,
  MERCADOPAGO_ACCESS_TOKEN: key,
  MERCADOPAGO_WEBHOOK_SECRET: key,
});

export function redisCredentials(env: NodeJS.ProcessEnv) {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url || token ? { url, token } : {
    url: env.KV_REST_API_URL?.trim(), token: env.KV_REST_API_TOKEN?.trim(),
  };
}

export function isProduction(env: NodeJS.ProcessEnv) {
  return env.VERCEL_ENV === "production" || env.APP_ENV === "production";
}

export function isReviewEnvironment(env: NodeJS.ProcessEnv) {
  return env.APP_ENV === "staging" || env.VERCEL_ENV === "preview";
}

export function allowsSimulatedPayments(env: NodeJS.ProcessEnv) {
  return !isProduction(env) && env.APP_ENV !== "staging" && !isCatalogOnly(env) && !env.MERCADOPAGO_ACCESS_TOKEN?.trim();
}

export function isCatalogOnly(env: NodeJS.ProcessEnv) {
  return env.CHECKOUT_ACCESS_MODE?.trim() === "paused" && !env.MERCADOPAGO_ACCESS_TOKEN?.trim();
}

export function isEditorialOnly(env: NodeJS.ProcessEnv) {
  return env.EDITORIAL_ONLY === "1" && isCatalogOnly(env) && !env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
}

const checkoutAccessMode = z.enum(["open", "pilot", "paused"]);
const appEnvironment = z.enum(["development", "test", "staging", "production"]);

function pilotEmails(env: NodeJS.ProcessEnv) {
  return (env.CHECKOUT_PILOT_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export function checkoutAccess(
  env: NodeJS.ProcessEnv, user: { email: string; emailVerified: boolean } | null, buyerEmail: string,
): "allowed" | "invitation_required" | "paused" {
  const mode = env.CHECKOUT_ACCESS_MODE?.trim() || "open";
  if (mode === "open") return "allowed";
  if (mode !== "pilot") return "paused";
  const email = user?.email.toLowerCase();
  return user?.emailVerified && email === buyerEmail.toLowerCase() && pilotEmails(env).includes(email)
    ? "allowed" : "invitation_required";
}

export function validateEnv(env: NodeJS.ProcessEnv) {
  const production = isProduction(env);
  const staging = env.APP_ENV === "staging";
  const hosted = production || staging;
  const values = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value?.trim()),
  );
  const redis = redisCredentials(env);
  values.UPSTASH_REDIS_REST_URL = redis.url || undefined;
  values.UPSTASH_REDIS_REST_TOKEN = redis.token || undefined;
  const database = Boolean(values.NEXT_PUBLIC_SUPABASE_URL ||
    values.NEXT_PUBLIC_SUPABASE_ANON_KEY || values.SUPABASE_SERVICE_ROLE_KEY);
  const payment = Boolean(values.MERCADOPAGO_ACCESS_TOKEN || values.MERCADOPAGO_WEBHOOK_SECRET);
  const paymentRequired = payment || (hosted && !isCatalogOnly(env));
  const publicResult = (hosted
    ? publicSchema.extend({ NEXT_PUBLIC_SITE_URL: hostedOrigin, NEXT_PUBLIC_SUPABASE_URL: hostedOrigin })
    : database ? publicSchema.partial({ NEXT_PUBLIC_SITE_URL: true }) : publicSchema.partial()
  ).safeParse(values);
  const serverResult = serverSchema.extend({
    SUPABASE_SERVICE_ROLE_KEY: hosted || database ? key : key.optional(),
    MERCADOPAGO_ACCESS_TOKEN: paymentRequired ? key : key.optional(),
    MERCADOPAGO_WEBHOOK_SECRET: paymentRequired ? key : key.optional(),
  }).safeParse(values);
  const protection = hosted ||
    Object.keys(protectionSchema.shape).some((name) => values[name]);
  const previewWithoutDatabase = env.VERCEL_ENV === "preview" && !hosted && !database && isCatalogOnly(env);
  const requireTurnstile = !previewWithoutDatabase || Boolean(values.NEXT_PUBLIC_TURNSTILE_SITE_KEY || values.TURNSTILE_SECRET_KEY);
  const configuredProtection = requireTurnstile ? protectionSchema : protectionSchema.partial({
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: true, TURNSTILE_SECRET_KEY: true,
  });
  const protectionResult = (protection ? configuredProtection : protectionSchema.partial()).safeParse(values);
  const companyResult = (production && !isEditorialOnly(env) ? companySchema : companySchema.partial()).safeParse(values);
  const invalid = [publicResult, serverResult, protectionResult, companyResult].flatMap((result) =>
    result.success ? [] : result.error.issues.map(({ path }) => path.join(".")),
  );
  if (env.EDITORIAL_ONLY && env.EDITORIAL_ONLY !== "0" && !isEditorialOnly(env)) invalid.push("EDITORIAL_ONLY");
  if (env.APP_ENV && (!appEnvironment.safeParse(env.APP_ENV).success ||
    (env.VERCEL_ENV === "production" && env.APP_ENV !== "production") ||
    (env.VERCEL_ENV && env.VERCEL_ENV !== "production" && env.APP_ENV === "production"))) {
    invalid.push("APP_ENV");
  }
  if (protection && !values.NEXT_PUBLIC_SITE_URL && !invalid.includes("NEXT_PUBLIC_SITE_URL")) {
    invalid.push("NEXT_PUBLIC_SITE_URL");
  }
  if (!hosted && payment && !database) invalid.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!hosted && database && !payment && publicResult.success) {
    const host = new URL(publicResult.data.NEXT_PUBLIC_SUPABASE_URL!).hostname;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
      invalid.push("MERCADOPAGO_ACCESS_TOKEN", "MERCADOPAGO_WEBHOOK_SECRET");
    }
  }
  if (values.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio") {
    const carrier = z.object({
      MELHOR_ENVIO_TOKEN: key,
      MELHOR_ENVIO_USER_AGENT: key,
      MELHOR_ENVIO_ORIGIN_CEP: z.string().regex(/^\d{8}$/),
      MELHOR_ENVIO_SANDBOX: z.enum(["0", "1"]).optional(),
    }).safeParse(values);
    if (!carrier.success) invalid.push(...carrier.error.issues.map(({ path }) => path.join(".")));
  }
  if (values.NEXT_PUBLIC_PRIVACY_OFFICER_NAME || values.NEXT_PUBLIC_PRIVACY_OFFICER_EMAIL) {
    if (!values.NEXT_PUBLIC_PRIVACY_OFFICER_NAME) invalid.push("NEXT_PUBLIC_PRIVACY_OFFICER_NAME");
    if (!z.email().safeParse(values.NEXT_PUBLIC_PRIVACY_OFFICER_EMAIL).success) invalid.push("NEXT_PUBLIC_PRIVACY_OFFICER_EMAIL");
  }
  if (values.BUNNY_STREAM_LIBRARY_ID || values.BUNNY_STREAM_EMBED_KEY) {
    if (!z.string().regex(/^\d+$/).safeParse(values.BUNNY_STREAM_LIBRARY_ID).success) invalid.push("BUNNY_STREAM_LIBRARY_ID");
    if (!values.BUNNY_STREAM_EMBED_KEY) invalid.push("BUNNY_STREAM_EMBED_KEY");
  }
  if (values.CHECKOUT_ACCESS_MODE && !checkoutAccessMode.safeParse(values.CHECKOUT_ACCESS_MODE.trim()).success) {
    invalid.push("CHECKOUT_ACCESS_MODE");
  }
  if (values.CHECKOUT_ACCESS_MODE?.trim() === "pilot") {
    if (!database) invalid.push("NEXT_PUBLIC_SUPABASE_URL");
    const emails = pilotEmails(env);
    if (!emails.length || emails.some((email) => !z.email().safeParse(email).success)) invalid.push("CHECKOUT_PILOT_EMAILS");
  }
  if (staging && values.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio" && values.MELHOR_ENVIO_SANDBOX === "0") {
    invalid.push("MELHOR_ENVIO_SANDBOX");
  }
  const fiscalMode = values.FOCUS_NFE_MODE;
  if (fiscalMode === "production") {
    if (!allowsProductionFiscal(env)) invalid.push("FOCUS_NFE_MODE");
    if (!values.FOCUS_NFE_PRODUCTION_TOKEN) invalid.push("FOCUS_NFE_PRODUCTION_TOKEN");
    const issuer = normalizedCnpj(values.FOCUS_NFE_PRODUCTION_CNPJ);
    if (!cnpjPattern.test(issuer) || issuer !== normalizedCnpj(values.NEXT_PUBLIC_COMPANY_CNPJ)) {
      invalid.push("FOCUS_NFE_PRODUCTION_CNPJ");
    }
  } else if (fiscalMode && fiscalMode !== "sandbox") {
    invalid.push("FOCUS_NFE_MODE");
  } else if (values.FOCUS_NFE_HOMOLOG_TOKEN || values.FOCUS_NFE_HOMOLOG_CNPJ) {
    if (!values.FOCUS_NFE_HOMOLOG_TOKEN) invalid.push("FOCUS_NFE_HOMOLOG_TOKEN");
    if (!cnpjPattern.test(normalizedCnpj(values.FOCUS_NFE_HOMOLOG_CNPJ))) invalid.push("FOCUS_NFE_HOMOLOG_CNPJ");
  }
  if (invalid.length) throw new Error(`Configuração inválida: ${[...new Set(invalid)].join(", ")}`);
}
