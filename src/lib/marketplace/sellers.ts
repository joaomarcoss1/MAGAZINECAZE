import { z } from "zod";
import { isValidCNPJ, isValidCPF, onlyDigits } from "@/lib/validators";

export const sellerStatusLabel = {
  pendente: "Em análise",
  aprovado: "Aprovada",
  recusado: "Recusada",
  suspenso: "Suspensa",
} as const;
export type SellerStatus = keyof typeof sellerStatusLabel;

export const reviewStatusLabel = { pendente: "Em análise", aprovado: "Publicado", recusado: "Recusado" } as const;

export const brazilianStates = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR",
  "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;

/** Nomes que não podem virar endereço de loja (confundem com páginas do site). */
const reservedSlugs = new Set(["admin", "api", "loja", "lojas", "vender", "vendedor", "magazine-caze", "caze", "oficial", "suporte", "ajuda"]);

export const sellerSlug = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, "Use de 3 a 48 letras minúsculas, números ou hífen.")
  .refine((slug) => !reservedSlugs.has(slug), "Este endereço é reservado.");

export const sellerApplication = z.object({
  storeName: z.string().trim().min(2, "Informe o nome da loja.").max(60),
  slug: sellerSlug,
  documentType: z.enum(["cpf", "cnpj"]),
  document: z.string().transform(onlyDigits),
  legalName: z.string().trim().min(3, "Informe o nome completo ou a razão social.").max(120),
  contactEmail: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(254),
  phone: z.string().transform(onlyDigits).pipe(z.string().regex(/^\d{10,11}$/, "Informe DDD e número.")),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  state: z.enum(brazilianStates, { error: "Escolha o estado." }),
  about: z.string().trim().max(600).default(""),
  terms: z.literal("on", { error: "Aceite os termos para continuar." }),
}).superRefine((value, ctx) => {
  const valid = value.documentType === "cpf" ? isValidCPF(value.document) : isValidCNPJ(value.document);
  if (!valid) ctx.addIssue({ code: "custom", path: ["document"], message: value.documentType === "cpf" ? "CPF inválido." : "CNPJ inválido." });
});

const money = z.string().trim().regex(/^\d{1,6}(?:[.,]\d{1,2})?$/, "Use um valor como 49,90.")
  .transform((value) => Math.round(Number(value.replace(",", ".")) * 100));

export const sellerProduct = z.object({
  id: z.guid().optional().or(z.literal("").transform(() => undefined)),
  title: z.string().trim().min(3, "Informe o nome do produto.").max(120),
  subtitle: z.string().trim().max(160).default(""),
  description: z.string().trim().min(20, "Descreva o produto com pelo menos 20 caracteres.").max(5000),
  type: z.enum(["fisico", "ebook", "curso"]),
  categorySlug: z.string().trim().min(1, "Escolha a categoria.").max(80),
  price: money.refine((cents) => cents >= 100 && cents <= 10_000_000, "Preço entre R$ 1,00 e R$ 100.000,00."),
  compareAt: z.union([z.literal("").transform(() => null), money]).prefault(""),
  stock: z.union([z.literal("").transform(() => null), z.string().regex(/^\d{1,5}$/).transform(Number)]).prefault(""),
  highlights: z.string().default("").transform((text) =>
    text.split("\n").map((line) => line.trim().slice(0, 120)).filter(Boolean).slice(0, 8)),
}).superRefine((value, ctx) => {
  if (value.compareAt !== null && value.compareAt <= value.price) {
    ctx.addIssue({ code: "custom", path: ["compareAt"], message: "O preço “de” precisa ser maior que o preço de venda." });
  }
});

export type FormState = { error?: string; fields?: Record<string, string>; ok?: boolean };

export function fieldErrors(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fields[key] ??= issue.message;
  }
  return fields;
}
