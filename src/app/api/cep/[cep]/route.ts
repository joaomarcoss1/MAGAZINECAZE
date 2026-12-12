import { metric } from "@vercel/functions";
import { z } from "zod";
import { cachedRedis } from "@/lib/cache/shared-redis";

const cepSchema = z.string().regex(/^\d{8}$/);
const address = z.object({
  street: z.string(), district: z.string(), city: z.string().min(1), state: z.string().regex(/^[A-Z]{2}$/),
});
const ttl = 86_400;

async function lookup(url: string, map: (value: Record<string, unknown>) => unknown) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500), next: { revalidate: ttl } });
    if (response.status === 404) return { missing: true };
    if (!response.ok) return {};
    const value = await response.json();
    if (value.erro) return { missing: true };
    const parsed = address.safeParse(map(value));
    return parsed.success ? { data: parsed.data } : {};
  } catch {
    return {};
  }
}

async function addressFor(cep: string) {
  const via = await lookup("https://viacep.com.br/ws/" + cep + "/json/", (v) => ({
    street: v.logradouro, district: v.bairro, city: v.localidade, state: v.uf,
  }));
  if (via.data) return via.data;
  const brasil = await lookup("https://brasilapi.com.br/api/cep/v1/" + cep, (v) => ({
    street: v.street ?? "", district: v.neighborhood ?? "", city: v.city, state: v.state,
  }));
  if (brasil.data) return brasil.data;
  return { status: via.missing && brasil.missing ? 404 : 503 };
}

export async function GET(_request: Request, { params }: { params: Promise<{ cep: string }> }) {
  const cep = cepSchema.safeParse((await params).cep);
  if (!cep.success) return Response.json({ error: "CEP inválido." }, { status: 422 });
  const start = performance.now();
  const { value, outcome } = await cachedRedis("cep", cep.data, ttl, address, () => addressFor(cep.data));
  metric("shipping.cache_ms", performance.now() - start, { kind: "cep", outcome });
  if ("status" in value) {
    return Response.json({ error: "Não foi possível localizar o endereço. Preencha manualmente." }, { status: value.status });
  }
  return Response.json(value, { headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" } });
}
