import { z } from "zod";

export function onlyDigits(s: string) {
  return s.replace(/\D/g, "");
}

export function isValidCPF(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
}

export function isValidCNPJ(value: string): boolean {
  const cnpj = onlyDigits(value);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  const digit = (len: number) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((total, weight, i) => total + Number(cnpj[i]) * weight, 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}

export const customerSchema = z.object({
  name: z.string().trim().min(5, "Informe nome e sobrenome").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido")),
  cpf: z.string().refine(isValidCPF, "CPF inválido").transform(onlyDigits),
  whatsappConsent: z.boolean().optional(),
  pixReminder: z.boolean().optional(),
  phone: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v.length >= 10 && v.length <= 11, "Telefone inválido"),
});

export const addressSchema = z.object({
  cep: z.string().transform(onlyDigits).refine((v) => v.length === 8, "CEP inválido"),
  street: z.string().trim().min(3, "Informe a rua"),
  number: z.string().trim().min(1, "Informe o número"),
  complement: z.string().trim().max(80).optional().default(""),
  district: z.string().trim().min(2, "Informe o bairro"),
  city: z.string().trim().min(2, "Informe a cidade"),
  state: z.string().trim().length(2, "UF inválida").toUpperCase(),
});

export const checkoutSchema = z.object({
  items: z
    .array(z.object({ id: z.string().min(1).max(64), variantId: z.guid().optional(), quantity: z.number().int().min(1).max(10) }))
    .min(1, "Carrinho vazio")
    .max(30).refine((items) => new Set(items.map((item) => item.id + ":" + (item.variantId ?? ""))).size === items.length, "Há produtos repetidos."),
  customer: customerSchema,
  address: addressSchema.optional(),
  cardBrick: z.boolean().optional(),
  freight: z.object({ id: z.string().regex(/^\d{1,10}$/), priceCents: z.number().int().min(0).max(1000000000) }).optional(),
  coupon: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/).optional(),
  captchaToken: z.string().min(1).max(2048).optional(),
  method: z.enum(["pix", "card"]),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type Customer = z.infer<typeof customerSchema>;
export type Address = z.infer<typeof addressSchema>;
