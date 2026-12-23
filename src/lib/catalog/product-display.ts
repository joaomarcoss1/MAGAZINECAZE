import type { Product } from "./types";

export type CartProduct = Pick<Product, "id" | "slug" | "title" | "type" | "priceCents" | "compareAtCents" | "coverTheme" | "coverIcon" | "imageUrl"> & Partial<Pick<Product, "externalUrl" | "externalStore">> & { variantId?: string };
export type ProductCardData = CartProduct & Pick<Product, "subtitle" | "badge" | "rating" | "reviewsCount" | "soldCount">;

export function cartProduct({ id, slug, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl, variantId, externalUrl, externalStore }: CartProduct): CartProduct {
  return { id, slug, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl, variantId, ...(externalUrl && { externalUrl, externalStore }) };
}

export function productCardData(product: ProductCardData): ProductCardData {
  const { subtitle, badge, rating, reviewsCount, soldCount } = product;
  return { ...cartProduct(product), subtitle, badge, rating, reviewsCount, soldCount };
}
