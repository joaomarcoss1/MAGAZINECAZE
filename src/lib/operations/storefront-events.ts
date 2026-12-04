export const storefrontEvents = ["view_item", "add_to_cart", "begin_checkout"] as const;
export type StorefrontEvent = typeof storefrontEvents[number];
