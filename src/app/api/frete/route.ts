import { z } from "zod";
import { getProductVariants, getProductsByIds } from "@/lib/catalog/repository";
import { FreightError, freightOptions, getFreightQuotes } from "@/lib/shipping/quotes";
import { limitRequest } from "@/lib/security/limits";

const schema = z.object({
  cep: z.string().regex(/^\d{8}$/),
  items: z.array(z.object({ id: z.string().min(1).max(64), variantId: z.guid().optional(), quantity: z.number().int().min(1).max(10) })).min(1).max(30)
    .refine((rows) => new Set(rows.map((row) => row.id + ":" + (row.variantId ?? ""))).size === rows.length),
});

export async function POST(request: Request) {
  const limited = await limitRequest(request, "freight");
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Informe o CEP e os itens válidos." }, { status: 422 });
  const ids = [...new Set(parsed.data.items.map((row) => row.id))];
  try {
    const [products, variants] = await Promise.all([getProductsByIds(ids), getProductVariants(ids)]);
    let subtotal = 0;
    const lines = parsed.data.items.flatMap((line) => {
      const product = products.find((row) => row.id === line.id);
      const options = variants.filter((row) => row.product_id === line.id);
      const option = options.find((row) => row.id === line.variantId);
      if (!product || (line.variantId ? !option || product.type !== "fisico" : product.type === "fisico" && options.length)) {
        throw new FreightError("Confira a disponibilidade e as opções do produto.");
      }
      const unitPriceCents = option?.price_cents ?? product.priceCents;
      subtotal += unitPriceCents * (product.type === "fisico" ? line.quantity : 1);
      return product.type === "fisico" ? [{ productId: line.id, variantId: line.variantId, unitPriceCents, quantity: line.quantity }] : [];
    });
    return Response.json(lines.length ? freightOptions(await getFreightQuotes(parsed.data.cep, lines, subtotal)) : []);
  } catch (err) {
    return Response.json({ error: err instanceof FreightError ? err.message : "Não foi possível cotar o frete." }, { status: 422 });
  }
}
