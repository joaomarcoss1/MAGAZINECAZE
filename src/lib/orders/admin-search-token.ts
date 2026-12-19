import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { orderSearch, type OrderSearch } from "./admin-filters";

const tokenValue = z.object({ search: orderSearch, expires: z.number().int() });
const validity = 15 * 60_000;

function encryptionKey() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return secret ? createHash("sha256").update("admin-order-search:" + secret).digest() : null;
}

export function createOrderSearchToken(userId: string, search: OrderSearch) {
  const key = encryptionKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(userId));
  const body = Buffer.concat([cipher.update(JSON.stringify({ search, expires: Date.now() + validity }), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function readOrderSearchToken(userId: string, token: string) {
  const key = encryptionKey();
  if (!key || !/^[A-Za-z0-9_-]{38,600}$/.test(token)) return null;
  try {
    const bytes = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const json = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    const parsed = tokenValue.safeParse(JSON.parse(json));
    return parsed.success && parsed.data.expires > Date.now() ? parsed.data.search : null;
  } catch {
    return null;
  }
}
