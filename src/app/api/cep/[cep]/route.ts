import { z } from "zod";

const cepSchema = z.string().regex(/^\d{8}$/);
const address = z.object({
  street: z.string(), district: z.string(), city: z.string().min(1), state: z.string().regex(/^[A-Z]{2}$/),
});

async function lookup(url: string, map: (value: Record<string, unknown>) => unknown) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500), next: { revalidate: 86400 } });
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

export async function GET(_request: Request, { params }: { params: Promise<{ cep: string }> }) {
  const cep = cepSchema.safeParse((await params).cep);
  if (!cep.success) return Response.json({ error: "CEP inválido." }, { status: 422 });
  const via = await lookup(`https://viacep.com.br/ws/${cep.data}/json/`, (v) => ({
    street: v.logradouro, district: v.bairro, city: v.localidade, state: v.uf,
  }));
  if (via.data) return Response.json(via.data);
  const brasil = await lookup(`https://brasilapi.com.br/api/cep/v1/${cep.data}`, (v) => ({
    street: v.street ?? "", district: v.neighborhood ?? "", city: v.city, state: v.state,
  }));
  if (brasil.data) return Response.json(brasil.data);
  return Response.json({ error: "Não foi possível localizar o endereço. Preencha manualmente." }, {
    status: via.missing && brasil.missing ? 404 : 503,
  });
}
