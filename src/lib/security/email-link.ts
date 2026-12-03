import { z } from "zod";

export const emailLink = z.object({
  type: z.enum(["email", "recovery"]),
  token_hash: z.string().regex(/^[A-Za-z0-9_-]{20,256}$/),
});
