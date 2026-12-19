import type { Metadata } from "next";
import { catalogQuery, type CatalogParams } from "./pagination";
import type { Category, Product, ProductVariant } from "./types";

const schemaOrg = "https://schema.org";
const schema = (name: string) => schemaOrg + "/" + name;
const price = (cents: number) => (cents / 100).toFixed(2);
const availability = (available: boolean) => schema(available ? "InStock" : "OutOfStock");

export function listingSeo(path: string, params: CatalogParams): Metadata {
  const query = catalogQuery(params);
  const filtered = Boolean(query.q || (path === "/produtos" && query.category) || query.type ||
    query.attribute || query.maxPrice !== undefined || query.sort !== "relevancia");
  const page = query.page ?? 1;
  return {
    alternates: { canonical: !filtered && page > 1 ? path + "?pagina=" + page : path },
    ...(filtered && { robots: { index: false, follow: true } }),
  };
}

type TrailItem = { name: string; path: string };

export function breadcrumbs(origin: string, ...items: TrailItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Início", path: "/" }, ...items].map(({ name, path }, index) => ({
      "@type": "ListItem", position: index + 1, name, item: new URL(path, origin).href,
    })),
  };
}

export const structuredGraph = (...entries: object[]) => ({ "@context": schemaOrg, "@graph": entries });

export function productStructuredData(input: {
  product: Product; variants: ProductVariant[]; image?: string; origin: string;
  category: Category | null; kitAvailable: boolean | null; seller: string; catalogOnly?: boolean;
}) {
  const { product, variants, image, origin, category, kitAvailable, seller } = input;
  const path = "/produto/" + encodeURIComponent(product.slug);
  const url = new URL(path, origin).href;
  const inStock = variants.filter((variant) => variant.stock > 0);
  const offered = inStock.length ? inStock : variants;
  const offer = variants.length ? {
    "@type": "AggregateOffer", offerCount: offered.length, priceCurrency: "BRL",
    lowPrice: price(Math.min(...offered.map((variant) => variant.price_cents))),
    highPrice: price(Math.max(...offered.map((variant) => variant.price_cents))), availability: availability(inStock.length > 0), url,
  } : {
    "@type": "Offer", priceCurrency: "BRL", price: price(product.priceCents),
    availability: availability(product.type !== "fisico" || ((product.stock ?? 0) > 0 && kitAvailable !== false)), url,
    seller: { "@type": "Organization", name: seller },
  };
  const entry = {
    "@type": "Product", "@id": url + "#produto", name: product.title, url,
    description: product.description || product.subtitle,
    ...(image && { image: [image] }), ...(product.sku && { sku: product.sku }),
    ...(product.reviewsCount > 0 && product.rating > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewsCount },
    }),
    ...(!input.catalogOnly && { offers: offer }),
  };
  const trail = breadcrumbs(origin,
    ...(category ? [{ name: category.name, path: "/categoria/" + encodeURIComponent(category.slug) }] : []),
    { name: product.title, path });
  const faq = product.faq?.length ? [{
    "@type": "FAQPage",
    mainEntity: product.faq.map(({ question, answer }) => ({
      "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  }] : [];
  return structuredGraph(entry, trail, ...faq);
}
