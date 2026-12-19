import type { Product } from "./types";

export type CartProduct = Pick<Product, "id" | "slug" | "title" | "type" | "priceCents" | "compareAtCents" | "coverTheme" | "coverIcon" | "imageUrl"> & { variantId?: string };
export type ProductCardData = CartProduct & Pick<Product, "subtitle" | "badge" | "rating" | "reviewsCount">;

export function cartProduct({ id, slug, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl, variantId }: CartProduct): CartProduct {
  return { id, slug, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl, variantId };
}

export function productCardData(product: ProductCardData): ProductCardData {
  const { subtitle, badge, rating, reviewsCount } = product;
  return { ...cartProduct(product), subtitle, badge, rating, reviewsCount };
}
