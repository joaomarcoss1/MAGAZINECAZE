import { checkRelease } from "./release-checks.mjs";

const [origin, product] = process.argv.slice(2);
if (!origin) {
  console.error("Informe a origem HTTPS e, opcionalmente, o slug de um produto público.");
  process.exitCode = 1;
} else {
  try {
    const checks = await checkRelease(origin, product);
    for (const { label, ok, status, detail } of checks) {
      console.log((ok ? "OK" : "PENDENTE") + " · " + label + (status ? " · HTTP " + status : "") + (detail ? " · " + detail : ""));
    }
    process.exitCode = checks.every(({ ok }) => ok) ? 0 : 1;
  } catch (error) {
    console.error(error instanceof TypeError ? "Endereço HTTPS inválido." : error.message);
    process.exitCode = 1;
  }
}
