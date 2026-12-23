export type ProductType = "curso" | "preparatorio" | "ebook" | "sistema" | "fisico";

export type CoverTheme = "atlantico" | "sol" | "caja" | "mandacaru" | "coral" | "noite";

export interface Category {
  slug: string;
  parentSlug?: string | null;
  name: string;
  description: string;
  icon: string; // nome do ícone lucide (ver components/ui/icon.tsx)
  theme: CoverTheme;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  type: ProductType;
  categorySlug: string;
  priceCents: number;
  compareAtCents: number | null;
  rating: number;
  reviewsCount: number;
  soldCount: number;
  badge: string | null;
  coverTheme: CoverTheme;
  coverIcon: string;
  imageUrl: string | null;
  highlights: string[];
  specs: Record<string, string>;
  /** Para físicos: estoque. Digitais: null (ilimitado). */
  stock: number | null;
  presentationVideoId?: string | null;
  faq?: { question: string; answer: string }[];
  affiliateCommissionBps?: number | null;
  accessDays?: number | null;
  renewalPercent?: number | null;
  licenseDeviceLimit?: number | null;
  weightGrams?: number | null;
  widthMm?: number | null;
  heightMm?: number | null;
  lengthMm?: number | null;
  featured: boolean;
  active: boolean;
  /** Entrega digital: caminho no Storage (ebook/sistema) ou URL da área do aluno (curso). */
  deliveryPath: string | null;
  /** Produto vendido por loja parceira (afiliado): o botão leva para este link. */
  externalUrl: string | null;
  externalStore: ExternalStore | null;
  createdAt: string;
  status?: "draft" | "active" | "archived";
  publishAt?: string | null;
  sku?: string | null;
  merchantEnabled?: boolean;
  merchantBrand?: string | null;
  merchantCondition?: "new" | "used" | "refurbished";
  gtin?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  promoPriceCents?: number | null;
  promoStartsAt?: string | null;
  promoEndsAt?: string | null;
}

export type ExternalStore = "amazon" | "mercadolivre" | "shopee" | "magalu" | "kabum";

export const externalStoreLabel: Record<ExternalStore, string> = {
  amazon: "Amazon",
  mercadolivre: "Mercado Livre",
  shopee: "Shopee",
  magalu: "Magalu",
  kabum: "KaBuM!",
};

export type SortOption = "relevancia" | "mais-vendidos" | "menor-preco" | "maior-preco" | "avaliacao" | "novidades";

export interface ProductQuery {
  q?: string;
  category?: string;
  type?: ProductType;
  sort?: SortOption;
  maxPrice?: number;
  limit?: number;
  page?: number;
  attribute?: { name: string; value: string };
}

export const productTypeLabel: Record<ProductType, string> = {
  curso: "Curso online",
  preparatorio: "Preparatório",
  ebook: "E-book",
  sistema: "Sistema",
  fisico: "Produto físico",
};

export function isDigital(p: Pick<Product, "type">): boolean {
  return p.type !== "fisico";
}

export function isExternal(p: Pick<Product, "externalUrl">): boolean {
  return Boolean(p.externalUrl);
}
export type ProductImage = { url: string; alt: string; position: number };

export type ProductVariant = { id: string; product_id: string; sku: string; label: string; price_cents: number; stock: number };
