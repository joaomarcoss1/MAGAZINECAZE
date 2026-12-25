/* global __ENV */
// Teste de carga só de leitura (catálogo, produto, busca). Não cria pedidos.
// Uso: k6 run -e BASE_URL=https://seu-dominio -e USUARIOS=200 scripts/carga-catalogo.k6.js
// Rode contra uma prévia da Vercel ou fora do horário de pico, e avise a equipe antes.
import { check, sleep } from "k6";
import http from "k6/http";

const base = (__ENV.BASE_URL ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) throw new Error("Informe BASE_URL.");
const users = Number(__ENV.USUARIOS ?? 50);

export const options = {
  scenarios: {
    navegacao: { executor: "ramping-vus", startVUs: 0, stages: [
      { duration: "1m", target: users }, { duration: "3m", target: users }, { duration: "30s", target: 0 },
    ] },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{page:catalogo}": ["p(95)<800"],
    "http_req_duration{page:busca}": ["p(95)<1200"],
  },
};

const pages = ["/", "/produtos", "/categoria/concursos", "/produto/enem-completo-2027", "/categoria/enem"];
const terms = ["enem", "redação", "concurso", "planilha", "fone"];

export default function navegar() {
  const page = pages[Math.floor(Math.random() * pages.length)];
  check(http.get(base + page, { tags: { page: "catalogo" } }), { "página 200": (r) => r.status === 200 });
  sleep(1 + Math.random() * 2);
  const term = terms[Math.floor(Math.random() * terms.length)];
  // 429 é o limite por visitante funcionando, não falha do site.
  check(http.get(`${base}/api/busca?q=${encodeURIComponent(term)}`, { tags: { page: "busca" }, responseCallback: http.expectedStatuses(200, 429) }),
    { "busca respondeu": (r) => r.status === 200 || r.status === 429 });
  sleep(1 + Math.random() * 3);
}
