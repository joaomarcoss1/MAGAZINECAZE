import { store } from "./config";

/** Frete fixo usado quando a cotação por transportadora está desativada. */
export const FLAT_SHIPPING_CENTS = 1990;

export function shippingFor(subtotalCents: number): number {
  return subtotalCents >= store.freeShippingFromCents ? 0 : FLAT_SHIPPING_CENTS;
}
