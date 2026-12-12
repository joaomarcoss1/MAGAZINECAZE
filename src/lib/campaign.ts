import { z } from "zod";

export const campaignCookie = "caze-campanha";
export const campaignMaxAge = 30 * 24 * 60 * 60;

const tag = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.-]{0,47}$/);
export const campaign = z.object({ source: tag, medium: tag.optional(), name: tag.optional() }).strict();
export type Campaign = z.infer<typeof campaign>;
