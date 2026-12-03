import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const directory = mkdtempSync(join(tmpdir(), "magazine-caze-tests-"));
const testNames = ["business", "fiscal", "freight", "labels", "pdf-watermark", "product-content", "security", "sitemap", "tracking"];
const bundledTests = testNames.map((name) => join(directory, name + ".test.js"));
try {
  await build({
    entryPoints: testNames.map((name) => `tests/${name}.test.ts`),
    outdir: directory,
    bundle: true,
    platform: "node",
    conditions: ["react-server"],
  });
  const result = spawnSync(process.execPath, ["--test", "tests/env.test.mjs", ...bundledTests], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
