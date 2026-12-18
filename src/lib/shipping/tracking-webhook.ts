import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function verifyTrackingSignature(body: Uint8Array, signature: string | null, secret: string) {
  if (!signature || !/^[A-Za-z0-9+/]{43}=$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "base64"));
}

export const trackingEvent = z.object({
  event: z.enum(["order.posted", "order.delivered", "order.undelivered", "order.paused", "order.suspended", "order.cancelled"]),
  data: z.object({
    id: z.guid(),
    tracking: z.string().nullish().transform((value) => value && /^[A-Za-z0-9-]{5,48}$/.test(value) ? value : null),
    posted_at: z.iso.datetime({ offset: true }).nullish().catch(null),
  }),
});

export async function readTrackingBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, bytes);
    bytes += value.byteLength;
    if (bytes > 16_384) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}
