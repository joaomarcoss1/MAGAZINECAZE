import { performance } from "node:perf_hooks";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
const paths = ["/categoria/teste-fase1?pagina=2", "/produtos?q=administracao+publica&categoria=teste-fase1"];
for (const path of paths) {
  const durations = [];
  for (let i = 0; i < 31; i++) {
    const start = performance.now();
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10000) });
    const body = (await response.text()).replace(/<!--[\s\S]*?-->/g, "");
    if (!response.ok || !body.includes(path.includes("?q=") ? "50 produtos" : "5000 produtos")) {
      throw new Error(`Resposta inesperada em ${path}. Confira os 5 mil produtos de homologação.`);
    }
    if (i) durations.push(performance.now() - start);
  }
  durations.sort((a, b) => a - b);
  console.info(`${path} — p95 HTTP ${durations[Math.ceil(durations.length * 0.95) - 1].toFixed(0)} ms (30 amostras)`);
}
