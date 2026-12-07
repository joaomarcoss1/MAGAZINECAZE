import { spawn } from "node:child_process";
import { once } from "node:events";
import { parseArgs } from "node:util";
import { withDemoServer } from "./demo-server.mjs";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { smoke: { type: "boolean" }, "catalog-users": { type: "string" } },
});
if (positionals.length > 1) throw new Error("Informe no máximo um caminho para o executável k6.");
const [k6 = "k6"] = positionals;
const catalogUsers = values["catalog-users"] ?? (values.smoke ? "1" : "8");
if (!/^[1-9][0-9]{0,3}$/.test(catalogUsers) || Number(catalogUsers) > 5000) {
  throw new Error("Informe de 1 a 5.000 usuários virtuais para o catálogo.");
}
await withDemoServer(async (_origin, port) => {
  const benchmarkEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("K6_")));
  const benchmark = spawn(k6, ["run", "--no-usage-report",
    "--env", "CAZE_LOCAL_PORT=" + port,
    "--env", "CAZE_BENCH_SMOKE=" + (values.smoke ? "1" : "0"),
    "--env", "CAZE_BENCH_CATALOG_USERS=" + catalogUsers,
    "scripts/benchmark-http.k6.js"], { env: benchmarkEnv, stdio: "inherit", windowsHide: true });
  const [status] = await once(benchmark, "exit");
  process.exitCode = status ?? 1;
});
