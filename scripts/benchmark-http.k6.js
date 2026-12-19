/* global __ENV */
import { check, sleep } from "k6";
import execution from "k6/execution";
import http from "k6/http";
import { Trend } from "k6/metrics";

const catalogLatency = new Trend("catalog_http_ms", true);
const checkoutLatency = new Trend("checkout_http_ms", true);

const port = __ENV.CAZE_LOCAL_PORT ?? "";
if (!/^\d{1,5}$/.test(port) || +port < 1024 || +port > 65535) {
  throw new Error("Use o executor local scripts/benchmark-local.mjs.");
}
const origin = "http://127.0.0.1:" + port;
const smoke = __ENV.CAZE_BENCH_SMOKE === "1";
const catalogUsers = Number(__ENV.CAZE_BENCH_CATALOG_USERS ?? (smoke ? 1 : 8));
if (!Number.isInteger(catalogUsers) || catalogUsers < 1 || catalogUsers > 5000) throw new Error("Quantidade de usuários do catálogo inválida.");
const productPath = "/produto/enem-completo-2027";

export const options = {
  discardResponseBodies: false,
  maxRedirects: 0,
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
  scenarios: {
    catalog: { executor: "constant-vus", vus: catalogUsers, duration: smoke ? "5s" : "60s", exec: "browse" },
    checkout: { executor: "constant-arrival-rate", rate: smoke ? 1 : 5, timeUnit: "1s", duration: smoke ? "5s" : "60s",
      preAllocatedVUs: smoke ? 1 : 8, maxVUs: smoke ? 2 : 16, exec: "checkout" },
  },
  thresholds: {
    "checks{flow:catalog}": ["rate>0.99"], "checks{flow:checkout}": ["rate>0.99"],
    "http_req_failed{flow:catalog}": ["rate<0.01"], "http_req_failed{flow:checkout}": ["rate<0.01"],
    dropped_iterations: ["count==0"],
  },
};

export function setup() {
  const home = http.get(origin + "/");
  if (home.status !== 200 || !home.body.includes("Modo demonstração")) throw new Error("O checkout deve estar em modo de demonstração.");
  return { nonce: Date.now().toString(16).slice(-8).padStart(8, "0") };
}

export function browse() {
  for (const path of ["/", "/produtos", productPath]) {
    const response = http.get(origin + path, { tags: { flow: "catalog" }, responseType: "none" });
    catalogLatency.add(response.timings.duration);
    check(response, { "catálogo responde HTTP 200": (r) => r.status === 200 }, { flow: "catalog" });
  }
  sleep(1);
}

export function checkout({ nonce }) {
  const suffix = execution.scenario.iterationInTest.toString(16).padStart(12, "0");
  const attempt = nonce + "-0000-4000-8000-" + suffix;
  const response = http.post(origin + "/api/checkout", JSON.stringify({
    items: [{ id: "demo-001", quantity: 1 }], method: "pix",
    customer: { name: "Pessoa de teste", email: attempt + "@example.invalid", cpf: "52998224725", phone: "85912345678" },
  }), { headers: { "Content-Type": "application/json", "Idempotency-Key": attempt }, tags: { flow: "checkout" } });
  checkoutLatency.add(response.timings.duration);
  check(response, { "checkout gera Pix simulado": (r) => r.status === 200 && /"orderId":"[0-9a-f-]+"/.test(r.body) }, { flow: "checkout" });
}
