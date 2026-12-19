import { isCatalogOnly, isEditorialOnly, validateEnv } from "../src/lib/env.ts";
import { cartWhatsAppSettings, whatsappSettings } from "../src/lib/notifications/whatsapp.ts";
import { ga4Env, metaConversionsEnv } from "../src/lib/analytics/env.ts";

const env = process.env;
const staging = process.argv[2] === "staging";
const target = staging ? "staging" : "produção";
const expectedEnvironment = staging ? "staging" : "production";
let invalid = [];
try {
  validateEnv({ ...env, APP_ENV: env.APP_ENV || expectedEnvironment });
} catch (error) {
  const match = error instanceof Error && /^Configuração inválida: ([A-Z_0-9, ]+)$/.exec(error.message);
  if (!match) throw new Error("Não foi possível validar a configuração de " + target + ".");
  invalid = match[1].split(", ");
}
if (env.APP_ENV && env.APP_ENV !== expectedEnvironment) invalid.push("APP_ENV");

const requiredIntegrations = isEditorialOnly(env) ? ["CRON_SECRET"] : ["CRON_SECRET", "RESEND_API_KEY", "ORDER_EMAIL_FROM"];
for (const key of requiredIntegrations) {
  if (!env[key]?.trim()) invalid.push(key);
}

for (const [enabled, settings] of [
  [env.NEXT_PUBLIC_ORDER_WHATSAPP_ENABLED === "1", whatsappSettings],
  [env.CART_RECOVERY_WHATSAPP_ENABLED === "1", cartWhatsAppSettings],
  [env.GA4_PURCHASE_ENABLED === "1" || env.GA4_FUNNEL_ENABLED === "1", (values) => ga4Env.safeParse(values)],
  [env.META_CONVERSIONS_ENABLED === "1", (values) => metaConversionsEnv.safeParse(values)],
]) {
  if (!enabled) continue;
  const result = settings(env);
  if (!result.success) invalid.push(...result.error.issues.map(({ path }) => path[0]));
}

if (invalid.length) {
  console.error("Configuração de " + target + " pendente");
  for (const key of new Set(invalid)) console.error("- " + key);
  process.exitCode = 1;
} else {
  console.log("Configuração básica de " + target + " preenchida. Valide os serviços com o checklist de lançamento.");
  if (isCatalogOnly(env)) {
    console.log("As compras estão pausadas. A validação de pagamentos ainda está pendente.");
  }
}
