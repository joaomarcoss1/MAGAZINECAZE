import { z } from "zod";
import type { Order } from "@/lib/orders/types";
import { store } from "@/lib/config";

export const invoiceKey = z.string().trim().regex(/^\d{44}$/);
const text = z.string().trim().min(1);
const amount = z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/)]).transform(Number).pipe(z.number().nonnegative());
const dimension = amount.pipe(z.number().positive());

export const labelSender = z.object({
  name: text, email: z.email(), phone: z.string().regex(/^\d{10,11}$/),
  company_document: z.string().regex(/^\d{14}$/),
  state_register: text, economic_activity_code: z.string().regex(/^\d{7}$/).optional(),
  address: text, complement: z.string().optional(), number: text, district: text, city: text,
  state_abbr: z.string().regex(/^[A-Z]{2}$/), postal_code: z.string().regex(/^\d{8}$/),
});

export const quotedPackages = z.array(z.object({
  dimensions: z.object({ height: dimension, width: dimension, length: dimension }),
  weight: dimension,
  insurance_value: amount,
})).min(1);

export function labelRequest(order: Order, sender: z.infer<typeof labelSender>, invoice: string, agency?: number) {
  const address = order.shippingAddress;
  const service = order.shippingService;
  const parcel = quotedPackages.safeParse(service?.packages);
  const physical = order.items.filter((item) => item.type === "fisico");
  if (!service || !/^\d{1,10}$/.test(service.id) || !address || !parcel.success || !physical.length) {
    throw new Error("O pedido precisa de uma cotação com os volumes do Melhor Envio.");
  }
  if (service.originCep && sender.postal_code !== service.originCep) {
    throw new Error("O CEP do remetente diverge da cotação gravada no pedido.");
  }
  if (/azul/i.test(service.carrier)) throw new Error("Este serviço deve ser contratado diretamente com a transportadora.");
  if (parcel.data.length > 1 && (/(correios|j&t|loggi)/i.test(service.carrier) || service.id === "27")) {
    throw new Error("Este serviço exige uma etiqueta por volume. Prepare os volumes pelo Melhor Envio.");
  }
  return {
    service: Number(service.id), agency, from: sender,
    to: { name: order.customer.name, email: order.customer.email, phone: order.customer.phone, document: order.customer.cpf,
      address: address.street, number: address.number, complement: address.complement, district: address.district, city: address.city,
      postal_code: address.cep, state_abbr: address.state, country_id: "BR" },
    products: physical.map((item) => ({ name: item.title, quantity: item.quantity, unitary_value: (item.unitPriceCents / 100).toFixed(2) })),
    volumes: parcel.data.map((item) => ({ ...item.dimensions, weight: item.weight })),
    options: { invoice: { key: invoice }, platform: store.name, receipt: false, own_hand: false,
      insurance_value: Number(parcel.data.reduce((total, item) => total + item.insurance_value, 0).toFixed(2)),
      tags: [{ tag: order.id, url: null }] },
  };
}

export function privatePrintUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && /^(?:[a-z0-9-]+\.)*melhorenvio\.com\.br$/.test(parsed.hostname) &&
      !parsed.username && !parsed.password && !parsed.port) return parsed.href;
  } catch {}
  return null;
}
