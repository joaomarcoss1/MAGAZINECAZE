const installmentLimit = (raw: string | undefined, fallback: number) => /^([1-9]|1[0-2])$/.test(raw ?? "") ? Number(raw) : fallback;
export const store = {
  name: "Magazine Cazé",
  shortName: "Cazé",
  tagline: "Conhecimento e oportunidades do Nordeste para o Brasil",
  description:
    "Cursos preparatórios para ENEM e concursos, cursos profissionalizantes, e-books, sistemas e achadinhos com entrega rápida. Pague com Pix ou em até 12x.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "contato@magazinecaze.com.br",
  whatsapp: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.trim() || "",
  legalName: process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME?.trim(),
  cnpj: process.env.NEXT_PUBLIC_COMPANY_CNPJ?.trim(),
  legalAddress: process.env.NEXT_PUBLIC_COMPANY_ADDRESS?.trim(),
  privacyOfficer: process.env.NEXT_PUBLIC_PRIVACY_OFFICER_NAME?.trim(),
  privacyEmail: process.env.NEXT_PUBLIC_PRIVACY_OFFICER_EMAIL?.trim(),
  maxInstallments: installmentLimit(process.env.NEXT_PUBLIC_CARD_MAX_INSTALLMENTS, 12),
  interestFreeInstallments: installmentLimit(process.env.NEXT_PUBLIC_CARD_INTEREST_FREE_LIMIT, 1),
  /** Valor mínimo por parcela em centavos. */
  minInstallmentCents: 1000,
  pixDiscountPercent: 5,
  freeShippingFromCents: 19900,
} as const;

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
);

export const isMercadoPagoConfigured = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim());

/** Modo demonstração: sem banco nem gateway configurados, a loja roda com dados de exemplo. */
export const isDemoMode = !isSupabaseConfigured;
