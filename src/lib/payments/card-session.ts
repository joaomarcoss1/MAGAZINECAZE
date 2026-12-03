import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const cardCookie = "caze-card-session";

export function signCardSession(id: string) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return null;
  const expires = Math.floor(Date.now() / 1000) + 1800;
  return `${expires}.${createHmac("sha256", secret).update(`card:${id}:${expires}`).digest("base64url")}`;
}

export function validCardSession(id: string, value?: string) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const parts = value?.split(".");
  if (!secret || parts?.length !== 2 || !/^\d{10}$/.test(parts[0]) || Number(parts[0]) <= Date.now() / 1000) return false;
  const signature = Buffer.from(parts[1]);
  const expected = Buffer.from(createHmac("sha256", secret).update(`card:${id}:${parts[0]}`).digest("base64url"));
  return signature.length === expected.length && timingSafeEqual(signature, expected);
}
