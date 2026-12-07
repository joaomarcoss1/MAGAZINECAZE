import { validateEnv } from "../src/lib/env.ts";

const env = process.env;
const staging = process.argv[2] === "staging";
const target = staging ? "staging" : "produção";
let invalid = [];
try {
  validateEnv({ ...env, APP_ENV: staging ? "staging" : "production" });
} catch (error) {
  const match = error instanceof Error && /^Configuração inválida: ([A-Z_0-9, ]+)$/.exec(error.message);
  if (!match) throw new Error("Não foi possível validar a configuração de " + target + ".");
  invalid = match[1].split(", ");
}

for (const key of ["CRON_SECRET", "RESEND_API_KEY", "ORDER_EMAIL_FROM"]) {
  if (!env[key]?.trim()) invalid.push(key);
}

if (env.NEXT_PUBLIC_SITE_URL && !invalid.includes("NEXT_PUBLIC_SITE_URL")) {
  const url = new URL(env.NEXT_PUBLIC_SITE_URL);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) invalid.push("NEXT_PUBLIC_SITE_URL");
}

if (invalid.length) {
  console.error("Configuração de " + target + " pendente");
  for (const key of invalid) console.error("- " + key);
  process.exitCode = 1;
} else {
  console.log("Configuração básica de " + target + " preenchida. Valide os serviços com o checklist de lançamento.");
}
