import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const testNames = ["business", "checkout-gateway", "commerce-rules", "fiscal", "freight", "labels", "marketplace", "pdf-watermark", "product-content", "security", "sitemap", "tracking"];
const tests = testNames.map((name) => `tests/${name}.test.ts`);

function runTests(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

if (process.argv.includes("--coverage")) {
  const scope = [
    "src/lib/{affiliate,campaign,cookie-consent,format,order-returns,shipping,staff-roles,supplier-orders,suppliers,validators}.ts",
    "src/lib/catalog/{admin-query,merchant-format,pagination,product-content,product-display}.ts",
    "src/lib/courses/bunny.ts",
    "src/lib/digital/pdf-watermark.ts",
    "src/lib/fiscal/{cancellation,focus,focus-files,xml}.ts",
    "src/lib/orders/{admin-filters,admin-search-token,types}.ts",
    "src/lib/payments/{brcode,card-session,mercadopago,mock}.ts",
    "src/lib/shipping/{carrier-response,free-shipping,label-data,tracking-webhook}.ts",
  ];
  runTests([
    "--conditions=react-server", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--import", "./scripts/resolve-test-typescript.mjs",
    "--experimental-test-coverage", "--test-coverage-include-all",
    "--test-coverage-lines=80",
    ...scope.map((glob) => "--test-coverage-include=" + glob),
    "--test", "tests/env.test.mjs", ...tests,
  ]);
} else {
  const directory = mkdtempSync(join(tmpdir(), "magazine-caze-tests-"));
  try {
    await build({
      entryPoints: tests, outdir: directory, bundle: true, platform: "node", conditions: ["react-server"],
    });
    const bundledTests = testNames.map((name) => join(directory, name + ".test.js"));
    runTests(["--test", "tests/env.test.mjs", ...bundledTests]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
