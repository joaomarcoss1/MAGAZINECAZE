import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { launch } from "puppeteer-core";
import { withDemoServer } from "./demo-server.mjs";

const runs = process.argv.includes("--quick") ? 1 : 3;
const minimumScore = 90;
const output = "test-results/lighthouse";
const routes = [
  { name: "home", path: "/", jsKiB: 260 },
  { name: "categoria", path: "/categoria/enem-vestibulares", jsKiB: 260 },
  { name: "produto", path: "/produto/enem-completo-2027", jsKiB: 280 },
  { name: "checkout", path: "/checkout", jsKiB: 270 },
];

function median(values) {
  return [...values].sort((first, second) => first - second)[Math.floor(values.length / 2)];
}

await withDemoServer(async (origin) => {
  await mkdir(output, { recursive: true });
  const browser = await launch({
    executablePath: chromium.executablePath(), headless: true, pipe: true,
    args: ["--disable-dev-shm-usage", "--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    const devtools = await page.createCDPSession();
    const product = routes.find(({ name }) => name === "produto");
    await page.goto(origin + product.path);
    await page.locator('::-p-aria([name="Só necessários"][role="button"])').click();
    await page.locator('::-p-aria([name="Comprar agora"][role="button"])').click();
    await page.waitForSelector('input[autocomplete="name"]', { visible: true });

    const summary = [];
    for (const route of routes) {
      const samples = [];
      const url = origin + route.path;
      for (let run = 1; run <= runs; run++) {
        await devtools.send("Network.clearBrowserCache");
        const result = await lighthouse(url, {
          output: "json", logLevel: "error",
          onlyCategories: ["performance"], formFactor: "mobile", disableStorageReset: true,
        }, undefined, page);
        const report = result?.lhr;
        if (!report || report.runtimeError || report.finalDisplayedUrl !== url) {
          throw new Error(route.name + ": Lighthouse não conseguiu medir a rota esperada. " + (report?.runtimeError?.message ?? ""));
        }
        const score = report.categories.performance.score;
        const bytes = report.audits["resource-summary"].details.items.find((item) => item.resourceType === "script")?.transferSize;
        if (score === null || !Number.isFinite(bytes)) throw new Error("Métricas indisponíveis em " + route.name);
        samples.push({ score: Math.round(score * 100), jsKiB: bytes / 1024 });
        await writeFile(join(output, route.name + "-" + run + ".json"), result.report);
      }
      const score = median(samples.map((sample) => sample.score));
      const jsKiB = median(samples.map((sample) => sample.jsKiB));
      summary.push({ route: route.path, score, jsKiB: Number(jsKiB.toFixed(1)), maxJsKiB: route.jsKiB, samples });
      console.log(route.path + " · Lighthouse " + score + "/100 · JavaScript " + jsKiB.toFixed(1) + "/" + route.jsKiB + " KiB");
      if (score < minimumScore || jsKiB > route.jsKiB) process.exitCode = 1;
    }
    await writeFile(join(output, "resumo.json"), JSON.stringify(summary, null, 2) + "\n");
  } finally {
    await browser.close();
  }
});
