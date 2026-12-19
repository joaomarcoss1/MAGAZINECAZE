import { z } from "zod";

export const affiliateCookie = "caze-afiliado";
export const affiliateMaxAge = 30 * 24 * 60 * 60;
export const affiliateCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{2,31}$/);
