import { spawn } from "node:child_process";
import { once } from "node:events";
import { withDemoServer } from "./demo-server.mjs";

const [k6 = "k6", mode] = process.argv.slice(2);
await withDemoServer(async (_origin, port) => {
  const benchmarkEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("K6_")));
  const benchmark = spawn(k6, ["run", "--no-usage-report", "--env", "CAZE_LOCAL_PORT=" + port, "--env", "CAZE_BENCH_SMOKE=" + (mode === "--smoke" ? "1" : "0"),
    "scripts/benchmark-http.k6.js"], { env: benchmarkEnv, stdio: "inherit", windowsHide: true });
  const [status] = await once(benchmark, "exit");
  process.exitCode = status ?? 1;
});
