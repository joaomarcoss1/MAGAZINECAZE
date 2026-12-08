import { parseArgs } from "node:util";
import { checkRelease } from "./release-checks.mjs";

try {
  const { positionals: [origin, product, extra], values } = parseArgs({
    allowPositionals: true, options: {
      revision: { type: "string" }, staging: { type: "boolean" }, "catalog-only": { type: "boolean" },
    },
  });
  if (!origin || extra) throw new Error("Informe a origem HTTPS e, opcionalmente, o slug de um produto público.");
  const checks = await checkRelease(origin, product, { ...values, catalogOnly: values["catalog-only"] });
  for (const { label, ok, status, detail } of checks) {
    console.log((ok ? "OK" : "PENDENTE") + " · " + label + (status ? " · HTTP " + status : "") + (detail ? " · " + detail : ""));
  }
  process.exitCode = checks.every(({ ok }) => ok) ? 0 : 1;
} catch (error) {
  console.error(error instanceof TypeError ? "Endereço HTTPS inválido." : error.message);
  process.exitCode = 1;
}
