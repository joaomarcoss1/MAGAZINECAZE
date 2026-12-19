import { z } from "zod";

export const storefrontEvents = ["view_item", "add_to_cart", "begin_checkout"] as const;
export type StorefrontEvent = typeof storefrontEvents[number];
export type StorefrontItem = { id: string; variantId?: string; quantity: number };

export const storefrontItems = z.array(z.object({
  id: z.uuid(), variantId: z.uuid().optional(), quantity: z.number().int().min(1).max(10),
}).strict()).min(1).max(30);
